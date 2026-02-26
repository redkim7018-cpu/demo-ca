# app/routers/room.py
from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect
from typing import Dict, List
import uuid
from util import log
from model import CreateRoomRequest, RoomInfo

# 방 관련 요청은 /rooms로 통일
router = APIRouter(prefix="/rooms", tags=["rooms"])

# 최대 인원
MAX_PLAYER = 8

# 연결된 플레이어 정보
class Player:
    def __init__(self, name: str, websocket: WebSocket = None):
        self.name = name
        self.websocket = websocket
        # 나중에 필요하면 닉네임, 점수 등도 추가 가능


# 방 목록. 각 방은 이름으로 구별되며, 그 안에는 방 id, 방 이름, 방 멤버들 리스트 등의 정보가 저장된다.
__rooms: Dict[str, Dict] = {}

def set_is_playing_room(room_id: str, bvalue: bool):
    if room_id in __rooms:
        __rooms[room_id]["is_playing"] = bvalue
    
def get_is_playing_room(room_id: str):
    if room_id in __rooms:
        return __rooms[room_id]["is_playing"]


# rooms로부터 RoomInfo를 생성할 때, 사용자가 임의로 생성한 객체는 못 읽는다.
# 따라서 Player.name만 추출
def get_room_info_response_model(room_id: str) -> RoomInfo:
    room = __rooms[room_id]
    member_names = [p.name for p in room["members"]]
    return RoomInfo(id=room["id"], name=room["name"], members=member_names, is_playing=room["is_playing"])


# 방 생성 요청 (POST /rooms)
@router.post("", response_model=RoomInfo)
def create_room(req: CreateRoomRequest):
    room_id = str(uuid.uuid4())
    room = {"id": room_id, "name": req.name, "members": []}
    __rooms[room_id] = room
    __rooms[room_id]["is_playing"] = False
    return room


# 방 목록 요청 (GET /rooms)
@router.get("", response_model=List[RoomInfo])
def get_room_list():
    room_ids = [room["id"] for room in __rooms.values()]
    return [get_room_info_response_model(i) for i in room_ids]


# 방 참가 요청 (POST /rooms/{room_id}/join?username=닉네임)
@router.post("/{room_id}/join", response_model=RoomInfo)
def join_room(room_id: str, username: str):

    if room_id not in __rooms:
        raise HTTPException(status_code=404, detail="대기방을 찾을 수 없습니다.")
    
    if __rooms[room_id]["is_playing"] == True:
        log(f'대기방 "{room_id}"에 "{username}" 님이 참가하려 했으나, 게임이 이미 실행 중이어서 거부되었습니다.', "ROOM")
        raise HTTPException(status_code=400, detail="게임이 이미 실행 중입니다.")

    if len(__rooms[room_id]["members"]) == 8:
        log(f'대기방 "{room_id}"에 "{username}" 님이 참가하려 했으나, 만원이어서 거부되었습니다.', "ROOM")
        raise HTTPException(status_code=400, detail="인원이 가득 찬 방입니다.")

    joiner = next(
        (player for player in __rooms[room_id]["members"] if player.name == username),
        None,
    )

    if joiner == None:
        __rooms[room_id]["members"].append(Player(username))
    else:
        joiner.name = username

    log(f'대기방 "{room_id}"에 "{username}" 님이 참가했습니다.', "ROOM")
    log(
        f'현재 대기방 참가자: {[player.name for player in __rooms[room_id]["members"]]}',
        "ROOM",
    )
    return get_room_info_response_model(room_id)


# 방 멤버 목록 요청 (GET /rooms/{room_id})
@router.get("/{room_id}/info", response_model=RoomInfo)
def get_room_info(room_id: str):
    return get_room_info_response_model(room_id)


# 방에서 나가기 요청 (POST /rooms/{room_id}/leave?username=닉네임)
@router.post("/{room_id}/leave", response_model=RoomInfo)
def leave_room(room_id: str, username: str):
    if room_id not in __rooms:
        raise HTTPException(status_code=404, detail="대기방을 찾을 수 없습니다.")

    leaver = next(
        (player for player in __rooms[room_id]["members"] if player.name == username),
        None,
    )

    if leaver != None:
        __rooms[room_id]["members"].remove(leaver)

    log(f'대기방 ID "{room_id}"에서 "{username}" 님이 나갔습니다.', "ROOM")
    log(
        f'현재 대기방 참가자: {[player.name for player in __rooms[room_id]["members"]]}',
        "ROOM",
    )

    # 빈 방 삭제
    if not __rooms[room_id]["members"]:
        del __rooms[room_id]

    return get_room_info_response_model(room_id)


# 방 참가 시 웹소켓 관리용 함수 (main에서 호출)
async def room_ws(websocket: WebSocket, room_id: str, username: str):
    await websocket.accept()

    if room_id not in __rooms:
        raise HTTPException(status_code=404, detail="대기방을 찾을 수 없습니다.")

    joiner = next(
        (player for player in __rooms[room_id]["members"] if player.name == username),
        None,
    )

    if joiner == None:
        __rooms[room_id]["members"].append(Player("no_name", websocket))
    else:
        joiner.websocket = websocket


    log(f"접속한 클라이언트 상태: {(joiner.name, joiner.websocket)}", "ROOM")

    try:
        while True:

            # 메시지가 없더라도 클라이언트가 연결 끊으면 여기서 예외 발생
            data = await websocket.receive_text()
            print(f"Message from {username}: {data}")

    except WebSocketDisconnect:
        leave_room(room_id, username)

# 연결된 모든 클라이언트에 메시지 보내기 (브로드캐스트)
async def broadcast(room_id, messageData):
    for player in __rooms[room_id]["members"]:
        await player.websocket.send_json(messageData)
        
def remove_room(room_id: str):
    if room_id in __rooms:
        del __rooms[room_id]