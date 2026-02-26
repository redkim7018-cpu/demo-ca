from typing import Any, List
from pydantic import BaseModel


# 방 요청 모델
class CreateRoomRequest(BaseModel):
    name: str


# 방 정보 모델
class RoomInfo(BaseModel):
    id: str
    name: str
    members: List[str]
    is_playing: bool


# WsManager가 사용하는 메시지 데이터
class WsData(BaseModel):
    type: str
    client_name: str
    payload: dict[str, Any] | None
    

# 게임방 초기화 데이터
class GameInitializeData(BaseModel):
    map: str
    players: dict[str, dict]
    spawnpoints: list[list[int, int]]
    board: list[list[int]]


# 클라이언트가 서버에게 보낼 데이터
class GameInputData(BaseModel):
    type: str  # 데이터 유형 ("move", "placeBomb", ...)
    player_name: str  # 플레이어 이름
    payload: dict[str, Any] = {}  # 세부 데이터는 payload에
