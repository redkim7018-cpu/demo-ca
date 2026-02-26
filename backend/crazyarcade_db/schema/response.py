from pydantic import BaseModel
from typing import List

# --- 크레이지 아케이드 게임 스키마 ---

class ItemSchema(BaseModel):
    id: int
    name: str
    description: str | None
    price: int
    image: str | None

    class Config:
        from_attributes = True

class PlayerSkillsetSchema(BaseModel):
    slot_number: int
    quantity: int # quantity added
    item: ItemSchema  # 아이템 상세 정보를 포함

    class Config:
        from_attributes = True

class StorageSchema(BaseModel):
    id: int
    quantity: int
    item: ItemSchema  # 아이템 상세 정보를 포함

    class Config:
        from_attributes = True

class PlayerSchema(BaseModel):
    id: str
    nickname: str
    level: int
    exp: int # EXP field added
    win_rate: float | None
    money: int
    # 관계된 데이터들을 함께 조회
    storages: List[StorageSchema] = []
    skillsets: List[PlayerSkillsetSchema] = []

    class Config:
        from_attributes = True

# 리스트 응답용 스키마
class ListItemResponse(BaseModel):
    items: List[ItemSchema]

class ListPlayerResponse(BaseModel):
    players: List[PlayerSchema]

class PlayerRankingSchema(BaseModel):
    nickname: str
    level: int

    class Config:
        from_attributes = True

class ListPlayerRankingResponse(BaseModel):
    ranking: List[PlayerRankingSchema]

class PlayerPasswordSchema(BaseModel):
    pw: str

class PlayerMoneySchema(BaseModel):
    money: int

class MatchSchema(BaseModel):
    id: int
    player_id: str
    is_winner: bool
    played_time: int
    cell_stepping_rank: int
    is_needle_used: bool
    is_saved_by_shield: bool
    saved_count: int

    class Config:
        from_attributes = True

class ListMatchResponse(BaseModel):
    matches: List[MatchSchema]

from datetime import datetime # Import datetime for kill_time

class KillLogSchema(BaseModel):
    id: int
    killer_id: str
    dead_id: str
    kill_time: datetime # Use datetime object

    # Relationships (optional, but good for detailed response)
    killer: PlayerSchema # Assuming PlayerSchema is detailed enough
    dead: PlayerSchema

    class Config:
        from_attributes = True

class ListKillLogResponse(BaseModel):
    kill_logs: List[KillLogSchema]

class RemainingSpinsSchema(BaseModel):
    id: int
    player_id: str
    count: int

    class Config:
        from_attributes = True

class LoginTimestampSchema(BaseModel):
    id: int
    player_id: str
    time: datetime

    class Config:
        from_attributes = True

class ListLoginTimestampResponse(BaseModel):
    login_timestamps: List[LoginTimestampSchema]