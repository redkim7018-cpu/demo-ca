from util import WsManager
from fastapi import WebSocket

class ChatManager(WsManager):
    
    def __init__(self, room_name: str):
        super().__init__("채팅방", room_name, "CHAT")
    
    async def _manage_message(self, websocket: WebSocket):
        
        # 클라이언트가 보낸 메시지 받기
        text = await websocket.receive_text()

        # 보낸이가 누군지 찾습니다.
        sender = None
        for conn in self.active_connections:
            if conn.websocket == websocket:
                sender = conn
                break

        # 방송
        await self.broadcast(
            type="chat",
            client_name=(sender.name if sender != None else ""),
            payload={"message": text},
        )