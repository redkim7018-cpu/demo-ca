
from fastapi import FastAPI, APIRouter, Body, HTTPException, Depends
from sqlalchemy.orm import Session
from typing import List, Dict, Any
from crazyarcade_db.database.orm import Match, KillLog, RemainingSpins, LoginTimestamp

# 모든 의존성 임포트
from crazyarcade_db.database.connection import get_db
from crazyarcade_db.database.orm import Player, Item
from crazyarcade_db.database.repository import (
    create_player, get_players, get_player_by_id, get_player_by_nickname, get_player_password_by_id, get_players_by_level_ranking, get_storage_by_player_id, get_skillset_by_player_id, get_player_money_by_id, purchase_item_for_player, use_item_for_player, sync_player_skillset, update_player_money, update_player_level, overwrite_player_storage, # Player
    create_match, get_match_by_id, get_matches_by_player_id, # Match
    create_kill_log, get_kill_logs_by_killer_id, get_kill_logs_by_dead_id, # KillLog
    create_remaining_spins, get_remaining_spins_by_player_id, update_remaining_spins_count, # RemainingSpins
    create_login_timestamp, get_login_timestamps_by_player_id, # LoginTimestamp
    create_item, get_items, get_item_by_id
)
from crazyarcade_db.schema.request import CreatePlayerRequest, CreateItemRequest, PurchaseItemRequest, UseItemRequest, SyncPlayerSkillsetRequest, UpdatePlayerMoneyRequest, UpdatePlayerLevelRequest, CreateMatchRequest, CreateKillLogRequest, CreateRemainingSpinsRequest, UpdateRemainingSpinsRequest, CreateLoginTimestampRequest, OverwriteStorageRequest, VerifyPasswordRequest
from crazyarcade_db.schema.response import (
    PlayerSchema, ListPlayerResponse, ItemSchema, ListItemResponse, ListPlayerRankingResponse,
    PlayerPasswordSchema, StorageSchema, PlayerSkillsetSchema, PlayerMoneySchema,
    MatchSchema, ListMatchResponse, # Match schemas added
    KillLogSchema, ListKillLogResponse, # KillLog schemas added
    RemainingSpinsSchema, # RemainingSpins schema added
    LoginTimestampSchema, ListLoginTimestampResponse # LoginTimestamp schemas added
)

db = APIRouter(prefix="/db")


# --- 크레이지 아케이드 게임 API ---

# === Player API ===
@db.post("/players", response_model=PlayerSchema, status_code=201, tags=["Player"])
def create_player_handler(request: CreatePlayerRequest, session: Session = Depends(get_db)):
    # 중복 아이디 및 닉네임 체크
    if get_player_by_id(session, player_id=request.id):
        raise HTTPException(status_code=409, detail="Player with this ID already exists")
    if get_player_by_nickname(session, nickname=request.nickname):
        raise HTTPException(status_code=409, detail="Player with this Nickname already exists")

    # !!! 중요 !!!
    # 실제 애플리케이션에서는 여기서 비밀번호를 해싱해야 합니다.
    # 예: from passlib.context import CryptContext
    # pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
    # hashed_password = pwd_context.hash(request.pw)
    player = Player(id=request.id, pw=request.pw, nickname=request.nickname)
    player = create_player(session=session, player=player)
    return player

@db.get("/players", tags=["Player"])
def get_players_handler(
    player_id: str | None = None,
    nickname: str | None = None, # Added nickname parameter
    session: Session = Depends(get_db)
):
    if player_id:
        player = get_player_by_id(session=session, player_id=player_id)
        if not player:
            raise HTTPException(status_code=404, detail="Player Not Found")
        return PlayerSchema.model_validate(player)
    elif nickname: # Handle nickname lookup
        player = get_player_by_nickname(session=session, nickname=nickname)
        if not player:
            raise HTTPException(status_code=404, detail="Player Not Found")
        return PlayerSchema.model_validate(player)
    else:
        players = get_players(session=session)
        return ListPlayerResponse(players=players)

@db.get("/players/ranking", response_model=ListPlayerRankingResponse, tags=["Player"])
def get_players_ranking_handler(session: Session = Depends(get_db)):
    players = get_players_by_level_ranking(session=session)
    return ListPlayerRankingResponse(ranking=players)

@db.post("/players/{player_id}/password", tags=["Player"])
def verify_player_password_handler(player_id: str, request: VerifyPasswordRequest, session: Session = Depends(get_db)):
    """
    플레이어 비밀번호를 검증합니다.
    - 요청 본문으로 받은 'pw'와 데이터베이스에 저장된 비밀번호를 비교합니다.
    - 일치하면 `{"verified": true}`를, 그렇지 않으면 401 오류를 반환합니다.
    - 플레이어가 존재하지 않으면 404 오류를 반환합니다.

    **보안 참고:** 실제 운영 환경에서는 비밀번호를 해싱하여 저장하고,
    해시값을 비교해야 합니다.
    """
    stored_pw = get_player_password_by_id(session=session, player_id=player_id)
    if not stored_pw:
        raise HTTPException(status_code=404, detail="Player Not Found")

    # !!! 중요: 실제 앱에서는 해시된 비밀번호를 비교해야 합니다. !!!
    # 예: pwd_context.verify(request.pw, stored_pw)
    if stored_pw == request.pw:
        return {"verified": True}
    else:
        raise HTTPException(status_code=401, detail="Password does not match")

@db.get("/players/{player_id}/storage", response_model=List[StorageSchema], tags=["Player"])
def get_player_storage_handler(player_id: str, session: Session = Depends(get_db)):
    storage_items = get_storage_by_player_id(session=session, player_id=player_id)
    if not storage_items:
        # 플레이어가 없거나 인벤토리가 비어있을 수 있음.
        # 플레이어가 없는 경우 404, 인벤토리가 비어있으면 빈 리스트 반환.
        # (get_player_by_id를 먼저 호출하여 플레이어 존재 여부 확인 가능)
        player_exists = get_player_by_id(session=session, player_id=player_id)
        if not player_exists:
            raise HTTPException(status_code=404, detail="Player Not Found")
        return [] # 플레이어는 있지만 인벤토리가 비어있으면 빈 리스트 반환
    return storage_items

@db.put("/players/{player_id}/storage", response_model=List[StorageSchema], tags=["Player"])
def overwrite_player_storage_handler(
    player_id: str,
    request: OverwriteStorageRequest,
    session: Session = Depends(get_db)
):
    # 플레이어 존재 여부 확인
    player_exists = get_player_by_id(session=session, player_id=player_id)
    if not player_exists:
        raise HTTPException(status_code=404, detail="Player Not Found")

    # 아이템 존재 여부 확인 (요청된 모든 item_id가 유효한지)
    for item_data in request.items:
        item_exists = get_item_by_id(session=session, item_id=item_data.item_id)
        if not item_exists:
            raise HTTPException(status_code=404, detail=f"Item Not Found: {item_data.item_id}")

    # 스토리지 덮어쓰기 처리
    updated_storage = overwrite_player_storage(
        session=session,
        player_id=player_id,
        new_storage_items=[item.model_dump() for item in request.items]
    )
    return updated_storage

@db.get("/players/{player_id}/skillset", response_model=List[PlayerSkillsetSchema], tags=["Player"])
def get_player_skillset_handler(player_id: str, session: Session = Depends(get_db)):
    skillset_items = get_skillset_by_player_id(session=session, player_id=player_id)
    if not skillset_items:
        player_exists = get_player_by_id(session=session, player_id=player_id)
        if not player_exists:
            raise HTTPException(status_code=404, detail="Player Not Found")
        return []
    return skillset_items

@db.get("/players/{player_id}/money", response_model=PlayerMoneySchema, tags=["Player"])
def get_player_money_handler(player_id: str, session: Session = Depends(get_db)):
    money = get_player_money_by_id(session=session, player_id=player_id)
    if money is None: # money could be 0, so check for None
        raise HTTPException(status_code=404, detail="Player Not Found")
    return PlayerMoneySchema(money=money)

@db.post("/players/{player_id}/purchase", response_model=StorageSchema, status_code=201, tags=["Player"])
def purchase_item_handler(
    player_id: str,
    request: PurchaseItemRequest,
    session: Session = Depends(get_db)
):
    # 플레이어 존재 여부 확인
    player_exists = get_player_by_id(session=session, player_id=player_id)
    if not player_exists:
        raise HTTPException(status_code=404, detail="Player Not Found")

    # 아이템 존재 여부 확인
    item_exists = get_item_by_id(session=session, item_id=request.item_id)
    if not item_exists:
        raise HTTPException(status_code=404, detail="Item Not Found")

    # 아이템 구매 처리
    updated_storage = purchase_item_for_player(
        session=session,
        player_id=player_id,
        item_id=request.item_id,
        quantity=request.quantity
    )
    if updated_storage is None:
        # If updated_storage is None, it means the item was removed from inventory (quantity <= 0)
        # or not added (initial quantity <= 0).
        # Returning 204 No Content indicates successful processing with no content to return.
        raise HTTPException(status_code=204, detail="Item removed from inventory or not added due to zero/negative quantity.")
    return updated_storage


@db.post("/players/{player_id}/use_item", response_model=StorageSchema, tags=["Player"])
def use_item_handler(
    player_id: str,
    request: UseItemRequest,
    session: Session = Depends(get_db)
):
    # 플레이어 존재 여부 확인
    player_exists = get_player_by_id(session=session, player_id=player_id)
    if not player_exists:
        raise HTTPException(status_code=404, detail="Player Not Found")

    # 아이템 존재 여부 확인 (인벤토리에 있는지 확인하는 것이 더 중요)
    # use_item_for_player 내부에서 처리되므로 여기서는 생략 가능하지만, 명시적으로 확인하는 것도 좋음
    item_in_inventory = get_storage_by_player_id(session=session, player_id=player_id)
    if not any(item.product_id == request.item_id for item in item_in_inventory):
        raise HTTPException(status_code=404, detail="Item not found in player's inventory.")

    # 아이템 사용 처리
    updated_storage = use_item_for_player(
        session=session,
        player_id=player_id,
        item_id=request.item_id,
        quantity=request.quantity
    )
    if updated_storage is None:
        # If updated_storage is None, it means the item was removed from inventory (quantity <= 0)
        raise HTTPException(status_code=204, detail="Item removed from inventory due to zero/negative quantity after use.")
    return updated_storage

@db.put("/players/{player_id}/skillset", response_model=List[PlayerSkillsetSchema], tags=["Player"])
def sync_player_skillset_handler(
    player_id: str,
    request: SyncPlayerSkillsetRequest,
    session: Session = Depends(get_db)
):
    # 플레이어 존재 여부 확인
    player_exists = get_player_by_id(session=session, player_id=player_id)
    if not player_exists:
        raise HTTPException(status_code=404, detail="Player Not Found")

    # 스킬셋 동기화 처리
    updated_skillset = sync_player_skillset(
        session=session,
        player_id=player_id,
        new_skillset_data=[slot.model_dump() for slot in request.skillset]
    )
    return updated_skillset

@db.put("/players/{player_id}/money", response_model=PlayerSchema, tags=["Player"])
def update_player_money_handler(
    player_id: str,
    request: UpdatePlayerMoneyRequest,
    session: Session = Depends(get_db)
):
    # 플레이어 존재 여부 확인
    player = get_player_by_id(session=session, player_id=player_id)
    if not player:
        raise HTTPException(status_code=404, detail="Player Not Found")

    # 돈 업데이트 처리
    updated_player = update_player_money(
        session=session,
        player_id=player_id,
        new_money=request.money
    )
    return updated_player


@db.put("/players/{player_id}/level", response_model=PlayerSchema, tags=["Player"])
def update_player_level_handler(
    player_id: str,
    request: UpdatePlayerLevelRequest,
    session: Session = Depends(get_db)
):
    # 플레이어 존재 여부 확인
    player = get_player_by_id(session=session, player_id=player_id)
    if not player:
        raise HTTPException(status_code=404, detail="Player Not Found")

    # 레벨 업데이트 처리
    updated_player = update_player_level(
        session=session,
        player_id=player_id,
        new_level=request.level
    )
    if not updated_player:
        raise HTTPException(status_code=404, detail="Player not found to update level.")
    return updated_player


# === Match API ===
@db.post("/matches", response_model=MatchSchema, status_code=201, tags=["Match"])
def create_match_handler(request: CreateMatchRequest, session: Session = Depends(get_db)):
    # 플레이어 존재 여부 확인
    player_exists = get_player_by_id(session=session, player_id=request.player_id)
    if not player_exists:
        raise HTTPException(status_code=404, detail="Player Not Found")

    match = Match(**request.model_dump())
    match = create_match(session=session, match=match)
    return match

@db.get("/matches/{match_id}", response_model=MatchSchema, tags=["Match"])
def get_match_handler(match_id: int, session: Session = Depends(get_db)):
    match = get_match_by_id(session=session, match_id=match_id)
    if not match:
        raise HTTPException(status_code=404, detail="Match Not Found")
    return match

@db.get("/players/{player_id}/matches", response_model=ListMatchResponse, tags=["Player"])
def get_player_matches_handler(player_id: str, session: Session = Depends(get_db)):
    # 플레이어 존재 여부 확인 (선택 사항: 매치 기록이 없어도 플레이어가 존재하면 빈 리스트 반환)
    player_exists = get_player_by_id(session=session, player_id=player_id)
    if not player_exists:
        raise HTTPException(status_code=404, detail="Player Not Found")

    matches = get_matches_by_player_id(session=session, player_id=player_id)
    return ListMatchResponse(matches=matches)


# === KillLog API ===
@db.post("/kill_logs", response_model=KillLogSchema, status_code=201, tags=["KillLog"])
def create_kill_log_handler(request: CreateKillLogRequest, session: Session = Depends(get_db)):
    # 킬러 및 데드 플레이어 존재 여부 확인
    killer_exists = get_player_by_id(session=session, player_id=request.killer_id)
    if not killer_exists:
        raise HTTPException(status_code=404, detail=f"Killer Player Not Found: {request.killer_id}")
    dead_exists = get_player_by_id(session=session, player_id=request.dead_id)
    if not dead_exists:
        raise HTTPException(status_code=404, detail=f"Dead Player Not Found: {request.dead_id}")

    kill_log = KillLog(**request.model_dump())
    kill_log = create_kill_log(session=session, kill_log=kill_log)
    return kill_log

@db.get("/players/{player_id}/kills", response_model=ListKillLogResponse, tags=["Player"])
def get_player_kills_handler(player_id: str, session: Session = Depends(get_db)):
    player_exists = get_player_by_id(session=session, player_id=player_id)
    if not player_exists:
        raise HTTPException(status_code=404, detail="Player Not Found")
        
    kill_logs = get_kill_logs_by_killer_id(session=session, killer_id=player_id)
    return ListKillLogResponse(kill_logs=kill_logs)

@db.get("/players/{player_id}/deaths", response_model=ListKillLogResponse, tags=["Player"])
def get_player_deaths_handler(player_id: str, session: Session = Depends(get_db)):
    player_exists = get_player_by_id(session=session, player_id=player_id)
    if not player_exists:
        raise HTTPException(status_code=404, detail="Player Not Found")
        
    kill_logs = get_kill_logs_by_dead_id(session=session, dead_id=player_id)
    return ListKillLogResponse(kill_logs=kill_logs)


# === RemainingSpins API ===
@db.post("/players/{player_id}/spins", response_model=RemainingSpinsSchema, status_code=201, tags=["Player"])
def create_player_spins_handler(
    player_id: str,
    request: CreateRemainingSpinsRequest,
    session: Session = Depends(get_db)
):
    # 플레이어 존재 여부 확인
    player_exists = get_player_by_id(session=session, player_id=player_id)
    if not player_exists:
        raise HTTPException(status_code=404, detail="Player Not Found")
    
    # 이미 남은 스핀 정보가 있는지 확인 (1대1 관계이므로)
    existing_spins = get_remaining_spins_by_player_id(session=session, player_id=player_id)
    if existing_spins:
        raise HTTPException(status_code=409, detail="Remaining spins already exists for this player.")

    remaining_spins = RemainingSpins(player_id=player_id, count=request.count)
    remaining_spins = create_remaining_spins(session=session, remaining_spins=remaining_spins)
    return remaining_spins

@db.get("/players/{player_id}/spins", response_model=RemainingSpinsSchema, tags=["Player"])
def get_player_spins_handler(player_id: str, session: Session = Depends(get_db)):
    remaining_spins = get_remaining_spins_by_player_id(session=session, player_id=player_id)
    if not remaining_spins:
        raise HTTPException(status_code=404, detail="Remaining spins not found for this player.")
    return remaining_spins

@db.put("/players/{player_id}/spins", response_model=RemainingSpinsSchema, tags=["Player"])
def update_player_spins_handler(
    player_id: str,
    request: UpdateRemainingSpinsRequest,
    session: Session = Depends(get_db)
):
    # 플레이어 존재 여부 확인
    player_exists = get_player_by_id(session=session, player_id=player_id)
    if not player_exists:
        raise HTTPException(status_code=404, detail="Player Not Found")

    updated_spins = update_remaining_spins_count(session=session, player_id=player_id, new_count=request.count)
    if not updated_spins:
        raise HTTPException(status_code=404, detail="Remaining spins not found for this player to update.")
    return updated_spins


# === LoginTimestamp API ===
@db.post("/players/{player_id}/login_timestamps", response_model=LoginTimestampSchema, status_code=201, tags=["Player"])
def create_login_timestamp_handler(
    player_id: str,
    request: CreateLoginTimestampRequest,
    session: Session = Depends(get_db)
):
    # 플레이어 존재 여부 확인
    player_exists = get_player_by_id(session=session, player_id=player_id)
    if not player_exists:
        raise HTTPException(status_code=404, detail="Player Not Found")
    
    login_timestamp = LoginTimestamp(player_id=player_id) # time is default
    login_timestamp = create_login_timestamp(session=session, login_timestamp=login_timestamp)
    return login_timestamp

@db.get("/players/{player_id}/login_timestamps", response_model=ListLoginTimestampResponse, tags=["Player"])
def get_player_login_timestamps_handler(player_id: str, session: Session = Depends(get_db)):
    player_exists = get_player_by_id(session=session, player_id=player_id)
    if not player_exists:
        raise HTTPException(status_code=404, detail="Player Not Found")
    
    login_timestamps = get_login_timestamps_by_player_id(session=session, player_id=player_id)
    return ListLoginTimestampResponse(login_timestamps=login_timestamps)

# === Item API ===
@db.post("/items", response_model=ItemSchema, status_code=201, tags=["Item"])
def create_item_handler(request: CreateItemRequest, session: Session = Depends(get_db)):
    item = Item(**request.model_dump())
    item = create_item(session=session, item=item)
    return item

@db.get("/items", response_model=ListItemResponse, tags=["Item"])
def get_items_handler(session: Session = Depends(get_db)):
    items = get_items(session=session)
    return ListItemResponse(items=items)

@db.get("/items/{item_id}", response_model=ItemSchema, tags=["Item"])
def get_item_handler(item_id: int, session: Session = Depends(get_db)):
    item = get_item_by_id(session=session, item_id=item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Item Not Found")
    return item
