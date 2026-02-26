# main.py
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from services.ws_game import GameManager
from services.ws_chat import ChatManager
from services.ws_lobby import LobbyManager
from services.ws_room import WaitingRoomManager
from web.room import router, set_is_playing_room
from crazyarcade_db.endpoint import db
from model import GameInitializeData
from util import log


app = FastAPI()

# 라우터 등록
app.include_router(router)
app.include_router(db)

# React 프론트에서 접근 가능하도록 CORS 허용
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


### 웹소켓 ###

# 채팅방 웹소켓 관리자입니다. 방은 이름(문자열)으로 구분됩니다.
ws_chatrooms: dict[str, ChatManager] = {}

# 게임방 웹소켓 관리자입니다. 방은 이름(문자열)으로 구분됩니다.
ws_gamerooms: dict[str, GameManager] = {}

# 대기방 웹소켓 관리자입니다. 방은 이름(문자열)으로 구분됩니다.
ws_waitingrooms: dict[str, WaitingRoomManager] = {}

# 로비 접속인원 목록입니다.
ws_lobby = LobbyManager(ws_waitingrooms)

# 로비 웹소켓
@app.websocket("/ws/lobby")
async def connect_lobby(websocket: WebSocket):
    await ws_lobby.connect(websocket)


# 대기방 웹소켓
@app.websocket("/ws/rooms/{room_id}")
async def connect_waitingroom(websocket: WebSocket, room_id: str):
    if room_id not in ws_waitingrooms:
        ws_waitingrooms[room_id] = WaitingRoomManager(room_id, ws_lobby.client_fetch_rooms)
    await ws_waitingrooms[room_id].connect(websocket)
    

# 채팅방 웹소켓
@app.websocket("/ws/chat/{chatroom_id}")
async def connect_chatroom(websocket: WebSocket, chatroom_id: str):
    if chatroom_id not in ws_chatrooms:
        ws_chatrooms[chatroom_id] = ChatManager(chatroom_id)
    await ws_chatrooms[chatroom_id].connect(websocket)


# 게임방 웹소켓
@app.websocket("/ws/game/{game_id}")
async def connect_gameroom(websocket: WebSocket, game_id: str):
    if game_id in ws_gamerooms:
        await ws_gamerooms[game_id].connect(websocket)


    
# 게임방 초기화 (POST /game_init/[게임방 ID])
@app.post("/game_init/{game_id}")
async def initialize_gameroom(game_id: str, req: GameInitializeData):
        
    # 대기방이 없거나 이미 게임방이 생성되었다면 초기화하지 않는다.
    if game_id not in ws_waitingrooms or game_id in ws_gamerooms:
        return
        
    # 게임방 생성
    gameroom = GameManager(game_id, ws_gamerooms, ws_waitingrooms[game_id].remove_room_ws)
    ws_gamerooms[game_id] = gameroom
    
    # 게임방 정보 초기화
    gameroom.SPAWNPOINT = req.spawnpoints
    gameroom.board = []
    for i in range(len(req.board)):
        row = []
        for j in range(len(req.board[i])):
            row.append(GameManager.create_element(req.board[i][j]))
        gameroom.board.append(row)
    
    # 플레이어별 정보 생성
    spawn_count = 0
    for player_name in req.players:
        
        player = {}
        player["position"] = req.spawnpoints[spawn_count]
        player["team"] = req.players[player_name]["team"]
        player["items"] = req.players[player_name]["items"]
        player["is_host"] = req.players[player_name]["isHost"]
        player["direction"] = []
        player["speed"] = 0.05
        player["strength"] = 1
        player["is_dying"] = False
        player["dying_timer"] = 5
        player["is_alive"] = True
        player["is_shielded"] = False
        player["shield_timer"] = 3
        player["bomb_limit"] = 1
        player["bomb_used"] = 0
        
        gameroom.gamestate["players"][player_name] = player
        spawn_count += 1
        
    # 대기방 잠금
    set_is_playing_room(game_id, True)
    
    log(f'게임 {game_id} 초기화 완료', "GAME")

    # 방 내 플레이어들에게 알림
    await ws_waitingrooms[game_id].broadcast(type="start")
    