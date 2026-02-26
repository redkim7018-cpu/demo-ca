from util import WsManager
from fastapi import WebSocket
from util import log
from web.room import get_is_playing_room, remove_room


class WaitingRoomManager(WsManager):

    def __init__(self, room_name: str, lobby_fetch_rooms: callable):
        super().__init__("대기방", room_name, "ROOM")

        self.lobby_fetch_rooms = lobby_fetch_rooms

        self.HOST = None
        self.players = {}

    async def _connect(self, websocket: WebSocket):
        await super()._connect(websocket)

        name = self.get_name(websocket)

        # 플레이어 상태 초기화
        self.players[name] = {}
        self.players[name]["isHost"] = False
        self.players[name]["isReady"] = False
        self.players[name]["items"] = {
            "1": {"needle": 3},
            "2": {"shield": 3},
            "3": {},
            "4": {},
            "5": {},
            "6": {},
        }

        # 접속 인원이 혼자면 방장으로 선정
        if len(self.active_connections) == 1:
            await self.appoint_host(websocket)

        # 변경된 플레이어 상태 모두에게 알림
        await self.broadcast_players_info()

    async def _manage_message(self, websocket: WebSocket):

        # 클라이언트가 보낸 메시지 받기
        data = await websocket.receive_json()

        # 보낸이가 누군지 찾습니다.
        sender = None
        for conn in self.active_connections:
            if conn.websocket == websocket:
                sender = conn
                break

        if data["type"] == "team_select":
            # 전체 플레이어별 팀 방송
            self.players[data["client_name"]]["team"] = data["payload"]["team"]
            await self.broadcast_players_info()
            await self.send_all_ready()
        elif data["type"] == "ready":
            # 플레이어 준비 상태 업데이트
            self.players[data["client_name"]]["isReady"] = data["payload"]["ready"]
            # 모든 플레이어가 준비된 상태인지 체크 후 방장에게 알림
            await self.send_all_ready()

        # 프론트에 변경된 플레이어 상태 알림
        await self.broadcast_players_info()

    async def _disconnect(self, websocket: WebSocket):

        name = self.get_name(websocket)

        # 연결 해제
        await super()._disconnect(websocket)

        # 플레이어 상태 업데이트
        del self.players[name]

        # 아직 인원이 남아 있는 경우
        if len(self.active_connections) > 0:

            # 방장이 나간 경우 새로운 방장을 선정합니다.
            if self.HOST == websocket:
                await self.appoint_host(self.active_connections[0].websocket)

            # 모든 플레이어가 준비된 상태인지 체크 후 프론트에 알림
            await self.send_all_ready()

            # 프론트에 변경된 플레이어 상태 알림
            await self.broadcast_players_info()

        # 게임이 실행 중이지 않은 상태인데 대기방에 아무도 없을 경우, 대기방을 종료합니다.
        elif not get_is_playing_room(self.room_name):
            log(
                f'대기방 "{self.room_name}"에 아무도 없습니다. 종료 중...',
                self.console_log_header,
            )
            await self.remove_room_ws()

    async def appoint_host(self, websocket: WebSocket):
        self.HOST = websocket
        await self.HOST.send_json({"type": "host"})
        name = self.get_name(websocket)
        self.players[name]["isHost"] = True
        self.players[name]["isReady"] = True

    async def send_all_ready(self):
        readyCount = 0
        for conn in self.active_connections:
            if self.players[conn.name]["isReady"]:
                readyCount += 1

        # 혼자 있거나 모두 준비되지 않으면 시작 불가능
        await self.HOST.send_json(
            {"type": "all_ready", "payload": len(self.players) > 1 and readyCount == len(self.players)}
        )

    # 모든 플레이어 정보 전송
    async def broadcast_players_info(self):
        await self.broadcast(type="get_player_info", payload=self.players)

    # 방 삭제
    async def remove_room_ws(self):
        remove_room(self.room_name)
        await self.lobby_fetch_rooms()
        del self
