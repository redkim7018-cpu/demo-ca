from pydantic import BaseModel, Field
from typing import List, Dict, Any

# --- 크레이지 아케이드 게임 스키마 ---

class CreatePlayerRequest(BaseModel):
    id: str = Field(..., max_length=20)
    pw: str = Field(..., min_length=4)
    nickname: str = Field(..., max_length=50)

class VerifyPasswordRequest(BaseModel):
    pw: str = Field(..., min_length=4)

class CreateItemRequest(BaseModel):
    name: str = Field(..., max_length=50)
    description: str | None = Field(None, max_length=256)
    price: int = Field(0, ge=0)
    image: str | None = Field(None, max_length=256)

# 참고: 실제 앱에서는 아이템 구매/획득 API를 통해 storage가 생성되지만,
# 여기서는 직접 생성을 위한 기본 요청 스키마를 정의합니다.

class CreateStorageRequest(BaseModel):
    player_id: str
    product_id: int
    quantity: int = Field(1, ge=1)

class CreatePlayerSkillsetRequest(BaseModel):
    player_id: str
    slot_number: int = Field(..., ge=1, le=6)
    item_id: int

class PurchaseItemRequest(BaseModel):
    item_id: int
    quantity: int = Field(1, ge=1)

class UseItemRequest(BaseModel):
    item_id: int
    quantity: int = Field(1, ge=1) # Quantity to use, must be at least 1

class StorageItem(BaseModel):
    item_id: int
    quantity: int = Field(..., ge=1) # Quantity must be at least 1 for items to be in storage

class OverwriteStorageRequest(BaseModel):
    items: List[StorageItem]

class SkillsetSlotRequest(BaseModel):
    slot_number: int = Field(..., ge=1, le=6)
    item_id: int | None = None # None means unequipped
    quantity: int = Field(1, ge=1) # quantity added

class SyncPlayerSkillsetRequest(BaseModel):
    skillset: List[SkillsetSlotRequest]

class UpdatePlayerMoneyRequest(BaseModel):
    money: int = Field(..., ge=0) # Money cannot be negative

class UpdatePlayerLevelRequest(BaseModel):
    level: int = Field(..., ge=1)

class CreateMatchRequest(BaseModel):
    player_id: str
    is_winner: bool = False
    played_time: int = Field(0, ge=0)
    cell_stepping_rank: int = Field(..., ge=1)
    is_needle_used: bool = False
    is_saved_by_shield: bool = False
    saved_count: int = Field(0, ge=0)

class CreateKillLogRequest(BaseModel):
    killer_id: str
    dead_id: str
    # kill_time will be set by the server (default CURRENT_TIMESTAMP)

class CreateRemainingSpinsRequest(BaseModel):
    count: int = Field(0, ge=0)

class UpdateRemainingSpinsRequest(BaseModel):
    count: int = Field(..., ge=0)

class CreateLoginTimestampRequest(BaseModel):
    player_id: str
    # time will be set by the server (default CURRENT_TIMESTAMP)