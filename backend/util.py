from fastapi import WebSocket, WebSocketDisconnect
import json
import asyncio
from datetime import datetime


# 연결된 플레이어 정보
class Client:
    def __init__(self, name: str, websocket: WebSocket = None):
        self.name = name
        self.websocket = websocket


# 웹소켓 관리 모듈입니다. 세션 이름과 방 이름을 짓고, 클라이언트를 연결할 수 있습니다.
class WsManager:

    # 송수신용 데이터 구조는 다음과 같습니다.
    # type: str
    # client_name: str
    # payload: dict[Any] | None

    def __init__(self, session_name: str, room_name: str, console_log_header: str = "INFO"):
        # 연결된 모든 클라이언트(WebSocket)들을 담아둘 리스트를 생성합니다.
        self.active_connections: list[Client] = []
        self.session_name = session_name
        self.room_name = room_name
        self.console_log_header = console_log_header

    # 새 클라이언트 연결
    async def _connect(self, websocket: WebSocket):

        # 연결 시도
        await websocket.accept()

        # 프론트로부터 초기 데이터 받아오기
        init_data = json.loads(await websocket.receive_text())
        client_name = init_data["client_name"]

        self.active_connections.append(Client(client_name, websocket))
        log(
            f'{self.session_name} "{self.room_name}"에 "{client_name}" 님이 들어왔습니다.',
            self.console_log_header,
        )
        log(
            f"현재 {self.session_name} 참가자: {[client.name for client in self.active_connections]}",
            self.console_log_header,
        )

        await self.broadcast(
            type="client_join", client_name=client_name, payload={"message": "님이 들어왔습니다."}
        )

    # 연결이 끊어진 클라이언트 제거
    async def _disconnect(self, websocket: WebSocket):

        # 끊어진 사람을 찾습니다.
        quitter = next(
            (conn for conn in self.active_connections if conn.websocket == websocket),
            None,
        )

        # 연결된 클라이언트 리스트에서 제거
        self.active_connections = [
            conn for conn in self.active_connections if conn != quitter
        ]
        log(
            f'{self.session_name} "{self.room_name}"에서 "{quitter.name}" 님이 나갔습니다.',
            self.console_log_header,
        )
        log(
            f"현재 {self.session_name} 참가자: {[client.name for client in self.active_connections]}",
            self.console_log_header,
        )

        # 방송
        await self.broadcast(
            type="client_exit", client_name=quitter.name, payload={"message": "님이 나갔습니다."}
        )

    # 연결된 모든 클라이언트에 메시지 보내기 (브로드캐스트)
    async def broadcast(self, **messageData):
        await asyncio.gather(
            *[conn.websocket.send_json(messageData) for conn in self.active_connections], return_exceptions=True
        )

    # 클라이언트에 채팅 세션 제공하는 함수
    async def connect(self, websocket: WebSocket):
        await self._connect(websocket)
        try:
            while True:
                await self._manage_message(websocket)    

        except WebSocketDisconnect:
            await self._disconnect(websocket)
            
    # 클라이언트가 보낸 데이터 처리하는 함수.
    # 내부 알고리즘은 오버라이딩할 수 있습니다.
    async def _manage_message(self, websocket: WebSocket):
        await websocket.receive_text()
        # ...        
        
    def get_members(self):
        return [client.name for client in self.active_connections]

    def get_name(self, websocket: WebSocket):
        return next((c.name for c in self.active_connections if c.websocket == websocket), None)


# 디버깅용 콘솔 메시지 출력 함수입니다.
def log(message: str, category: str = "INFO"):
    now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    print(f"[{category}]: {message} - {now}")
