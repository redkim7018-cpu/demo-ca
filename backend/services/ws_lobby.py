from util import WsManager
from fastapi import WebSocket

class LobbyManager(WsManager):
        
    def __init__(self, waitingrooms):
        super().__init__("로비", "lobby", "LBBY")
        self.waitingrooms = waitingrooms
        
    async def _manage_message(self, websocket: WebSocket):
        
        # 클라이언트가 보낸 메시지 받기
        data = await websocket.receive_json()  # 클라가 보내는 JSON

        # 보낸이가 누군지 찾습니다.
        sender = None
        for conn in self.active_connections:
            if conn.websocket == websocket:
                sender = conn
                break

        # 방 목록 갱신 요청이 들어온 경우
        if data["type"] == "fetch_rooms":
            await self.client_fetch_rooms()

    async def client_fetch_rooms(self):
        # 로비에 있는 전체 클라이언트에 방송
        await self.broadcast(
            type="fetch_rooms"
        )