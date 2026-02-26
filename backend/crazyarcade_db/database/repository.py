
from sqlalchemy import select, delete
from sqlalchemy.orm import Session, selectinload
from typing import List, Dict, Any

# 모든 ORM 모델 임포트
from crazyarcade_db.database.orm import Player, Item, Storage, PlayerSkillset, Match, KillLog, RemainingSpins, LoginTimestamp

# --- 크레이지 아케이드 게임 리포지토리 ---

# === Player ===
def create_player(session: Session, player: Player) -> Player:
    session.add(instance=player)
    session.commit()
    session.refresh(instance=player)
    return player

def get_players(session: Session) -> List[Player]:
    # selectinload 옵션으로 연관된 storages, skillsets 데이터를 함께 로딩하여 N+1 문제 방지
    return list(session.scalars(
        select(Player)
        .options(
            selectinload(Player.storages).selectinload(Storage.item),
            selectinload(Player.skillsets).selectinload(PlayerSkillset.item)
        )
    ))

def get_player_by_id(session: Session, player_id: str) -> Player | None:
    # 단일 플레이어 조회 시에도 연관 데이터 로딩
    return session.scalar(
        select(Player)
        .where(Player.id == player_id)
        .options(
            selectinload(Player.storages).selectinload(Storage.item),
            selectinload(Player.skillsets).selectinload(PlayerSkillset.item)
        )
    )

def get_player_by_nickname(session: Session, nickname: str) -> Player | None:
    return session.scalar(select(Player).where(Player.nickname == nickname))

def get_player_password_by_id(session: Session, player_id: str) -> str | None:
    # 플레이어 ID로 비밀번호만 조회
    result = session.scalar(select(Player.pw).where(Player.id == player_id))
    return result

def get_players_by_level_ranking(session: Session, limit: int = 15) -> List[Player]:
    return list(session.scalars(
        select(Player)
        .order_by(Player.level.desc())
        .limit(limit)
    ))

def get_storage_by_player_id(session: Session, player_id: str) -> List[Storage]:
    return list(session.scalars(
        select(Storage)
        .where(Storage.player_id == player_id)
        .options(selectinload(Storage.item)) # 아이템 정보 함께 로딩
    ))

def get_skillset_by_player_id(session: Session, player_id: str) -> List[PlayerSkillset]:
    return list(session.scalars(
        select(PlayerSkillset)
        .where(PlayerSkillset.player_id == player_id)
        .options(selectinload(PlayerSkillset.item)) # 아이템 정보 함께 로딩
    ))

def get_player_money_by_id(session: Session, player_id: str) -> int | None:
    # 플레이어 ID로 돈(money)만 조회
    result = session.scalar(select(Player.money).where(Player.id == player_id))
    return result

def purchase_item_for_player(
    session: Session, player_id: str, item_id: int, quantity: int
) -> Storage | None: # Changed return type
    # 플레이어가 해당 아이템을 이미 가지고 있는지 확인
    existing_storage = session.scalar(
        select(Storage)
        .where(Storage.player_id == player_id, Storage.product_id == item_id)
    )

    if existing_storage:
        # 이미 가지고 있다면 수량 업데이트
        existing_storage.quantity += quantity
        if existing_storage.quantity <= 0: # Check if quantity is 0 or less
            session.delete(existing_storage) # Delete the item
            session.commit()
            return None # Return None if item is deleted
        else:
            session.add(existing_storage)
            session.commit()
            session.refresh(existing_storage)
            return existing_storage
    else:
        # 처음 구매하는 아이템이라면 새로 추가
        # If quantity is 0 or less for a new item, don't add it
        if quantity <= 0:
            return None

        new_storage = Storage(
            player_id=player_id, product_id=item_id, quantity=quantity
        )
        session.add(new_storage)
        session.commit()
        session.refresh(new_storage)
        return new_storage


def use_item_for_player(
    session: Session, player_id: str, item_id: int, quantity: int
) -> Storage | None:
    # 플레이어가 해당 아이템을 가지고 있는지 확인
    existing_storage = session.scalar(
        select(Storage)
        .where(Storage.player_id == player_id, Storage.product_id == item_id)
    )

    if not existing_storage:
        # 아이템이 없으면 사용할 수 없음
        return None

    # 수량 감소
    existing_storage.quantity -= quantity
    if existing_storage.quantity <= 0:
        # 수량이 0 이하가 되면 아이템 삭제
        session.delete(existing_storage)
        session.commit()
        return None
    else:
        session.add(existing_storage)
        session.commit()
        session.refresh(existing_storage)
        return existing_storage
    
def overwrite_player_storage(
    session: Session, player_id: str, new_storage_items: List[Dict[str, Any]]
) -> List[Storage]:
    # 기존 스토리지 아이템 삭제
    session.execute(delete(Storage).where(Storage.player_id == player_id))

    # 새로운 스토리지 아이템 추가
    created_storage_items = []
    for item_data in new_storage_items:
        new_storage = Storage(
            player_id=player_id,
            product_id=item_data["item_id"],
            quantity=item_data["quantity"]
        )
        session.add(new_storage)
        created_storage_items.append(new_storage)

    session.commit()

    # 새로 생성된 스토리지 아이템 반환 (연관된 아이템 정보도 함께 로딩)
    return list(session.scalars(
        select(Storage)
        .where(Storage.player_id == player_id)
        .options(selectinload(Storage.item))
    ))

def sync_player_skillset(
    session: Session, player_id: str, new_skillset_data: List[Dict[str, Any]]
) -> List[PlayerSkillset]:
    # 현재 플레이어의 스킬셋 조회
    current_skillset = session.scalars(
        select(PlayerSkillset).where(PlayerSkillset.player_id == player_id)
    ).all()

    current_skillset_map = {
        (s.player_id, s.slot_number): s for s in current_skillset
    }
    new_skillset_map = {
        (player_id, data["slot_number"]): data for data in new_skillset_data
    }

    items_to_add = []
    items_to_update = []
    items_to_delete = []

    # 삭제 및 업데이트 대상 식별
    for (p_id, slot_num), current_item in current_skillset_map.items():
        if (p_id, slot_num) not in new_skillset_map:
            items_to_delete.append(current_item)
        else:
            new_item_data = new_skillset_map[(p_id, slot_num)]
            new_item_id = new_item_data["item_id"]
            new_quantity = new_item_data["quantity"] # Get new quantity

            if current_item.item_id != new_item_id or current_item.quantity != new_quantity: # Check quantity change
                # item_id가 None이면 삭제, 아니면 업데이트
                if new_item_id is None:
                    items_to_delete.append(current_item)
                else:
                    current_item.item_id = new_item_id
                    current_item.quantity = new_quantity # Update quantity
                    items_to_update.append(current_item)

    # 추가 대상 식별
    for (p_id, slot_num), new_item_data in new_skillset_map.items():
        if (p_id, slot_num) not in current_skillset_map:
            if new_item_data["item_id"] is not None: # None이 아닌 경우에만 추가
                items_to_add.append(
                    PlayerSkillset(
                        player_id=p_id,
                        slot_number=slot_num,
                        item_id=new_item_data["item_id"],
                        quantity=new_item_data["quantity"], # Add quantity
                    )
                )

    # 변경 사항 적용
    for item in items_to_delete:
        session.delete(item)
    for item in items_to_update:
        session.add(item)
    for item in items_to_add:
        session.add(item)

    session.commit()

    # 업데이트된 스킬셋 반환 (연관된 아이템 정보도 함께 로딩)
    return list(session.scalars(
        select(PlayerSkillset)
        .where(PlayerSkillset.player_id == player_id)
        .options(selectinload(PlayerSkillset.item))
    ))

def update_player_money(session: Session, player_id: str, new_money: int) -> Player | None:
    player = session.scalar(select(Player).where(Player.id == player_id))
    if player:
        player.money = new_money
        session.add(player)
        session.commit()
        session.refresh(player)
    return player


def update_player_level(session: Session, player_id: str, new_level: int) -> Player | None:
    player = session.scalar(select(Player).where(Player.id == player_id))
    if player:
        player.level = new_level
        session.add(player)
        session.commit()
        session.refresh(player)
    return player


# === Match ===
def create_match(session: Session, match: Match) -> Match:
    session.add(instance=match)
    session.commit()
    session.refresh(instance=match)
    return match

def get_match_by_id(session: Session, match_id: int) -> Match | None:
    return session.scalar(select(Match).where(Match.id == match_id))

def get_matches_by_player_id(session: Session, player_id: str) -> List[Match]:
    return list(session.scalars(
        select(Match)
        .where(Match.player_id == player_id)
        .options(selectinload(Match.player)) # 플레이어 정보 함께 로딩
    ))


# === KillLog ===
def create_kill_log(session: Session, kill_log: KillLog) -> KillLog:
    session.add(instance=kill_log)
    session.commit()
    session.refresh(instance=kill_log)
    return kill_log

def get_kill_logs_by_killer_id(session: Session, killer_id: str) -> List[KillLog]:
    return list(session.scalars(
        select(KillLog)
        .where(KillLog.killer_id == killer_id)
        .options(selectinload(KillLog.killer), selectinload(KillLog.dead))
    ))

def get_kill_logs_by_dead_id(session: Session, dead_id: str) -> List[KillLog]:
    return list(session.scalars(
        select(KillLog)
        .where(KillLog.dead_id == dead_id)
        .options(selectinload(KillLog.killer), selectinload(KillLog.dead))
    ))


# === RemainingSpins ===
def create_remaining_spins(session: Session, remaining_spins: RemainingSpins) -> RemainingSpins:
    session.add(instance=remaining_spins)
    session.commit()
    session.refresh(instance=remaining_spins)
    return remaining_spins

def get_remaining_spins_by_player_id(session: Session, player_id: str) -> RemainingSpins | None:
    return session.scalar(
        select(RemainingSpins)
        .where(RemainingSpins.player_id == player_id)
        .options(selectinload(RemainingSpins.player))
    )

def update_remaining_spins_count(session: Session, player_id: str, new_count: int) -> RemainingSpins | None:
    remaining_spins = session.scalar(
        select(RemainingSpins).where(RemainingSpins.player_id == player_id)
    )
    if remaining_spins:
        remaining_spins.count = new_count
        session.add(remaining_spins)
        session.commit()
        session.refresh(remaining_spins)
    return remaining_spins


# === LoginTimestamp ===
def create_login_timestamp(session: Session, login_timestamp: LoginTimestamp) -> LoginTimestamp:
    session.add(instance=login_timestamp)
    session.commit()
    session.refresh(instance=login_timestamp)
    return login_timestamp

def get_login_timestamps_by_player_id(session: Session, player_id: str) -> List[LoginTimestamp]:
    return list(session.scalars(
        select(LoginTimestamp)
        .where(LoginTimestamp.player_id == player_id)
        .options(selectinload(LoginTimestamp.player))
    ))


# === Item ===
def create_item(session: Session, item: Item) -> Item:
    session.add(instance=item)
    session.commit()
    session.refresh(instance=item)
    return item

def get_items(session: Session) -> List[Item]:
    return list(session.scalars(select(Item)))


def get_item_by_id(session: Session, item_id: int) -> Item | None:
    return session.scalar(select(Item).where(Item.id == item_id))
