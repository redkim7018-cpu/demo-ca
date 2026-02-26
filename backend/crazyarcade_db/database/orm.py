from sqlalchemy.orm import declarative_base, relationship
from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    Boolean,
    ForeignKey,
    CheckConstraint,
    DateTime, # DateTime added
)
from sqlalchemy.sql import func # func added

# ORM 모델의 기본이 되는 Base 클래스
Base = declarative_base()


# --- 크레이지 아케이드 게임 모델 ---

class Item(Base):
    """
    아이템 정보를 담는 ORM 모델 (item 테이블)
    """
    __tablename__ = 'item'

    id = Column(Integer, primary_key=True)
    name = Column(String(50), nullable=False)
    description = Column(String(256), nullable=True)
    price = Column(Integer, nullable=True)
    image = Column(String(256), nullable=True)

    # Relationships
    storages = relationship("Storage", back_populates="item")
    skillsets = relationship("PlayerSkillset", back_populates="item")

    __table_args__ = (
        CheckConstraint('price >= 0', name='price_positive'),
    )

    def __repr__(self):
        return f"<Item(id={self.id}, name='{self.name}', price={self.price})>"


class Player(Base):
    """
    플레이어 정보를 담는 ORM 모델 (player 테이블)
    """
    __tablename__ = 'player'

    id = Column(String(20), primary_key=True)
    pw = Column(String(255), nullable=False)  # 실제 앱에서는 해싱된 비밀번호를 저장해야 합니다.
    nickname = Column(String(50), nullable=False, unique=True)
    level = Column(Integer, default=1, nullable=False)
    exp = Column(Integer, default=0, nullable=False) # EXP column added
    win_rate = Column(Float, nullable=True)
    money = Column(Integer, default=0, nullable=False)

            # Relationships
    storages = relationship("Storage", back_populates="player", cascade="all, delete-orphan")
    skillsets = relationship("PlayerSkillset", back_populates="player", cascade="all, delete-orphan")
    matches = relationship("Match", back_populates="player", cascade="all, delete-orphan") # Match relationship added
    killed_by_me = relationship("KillLog", foreign_keys="[KillLog.killer_id]", back_populates="killer", cascade="all, delete-orphan")
    killed_me = relationship("KillLog", foreign_keys="[KillLog.dead_id]", back_populates="dead", cascade="all, delete-orphan")
    remaining_spins = relationship("RemainingSpins", back_populates="player", uselist=False, cascade="all, delete-orphan") # One-to-one relationship
    login_timestamps = relationship("LoginTimestamp", back_populates="player", cascade="all, delete-orphan")

    __table_args__ = (
        CheckConstraint('money >= 0', name='money_positive'),
    )

    def __repr__(self):
        return f"<Player(id='{self.id}', nickname='{self.nickname}')>"


class Storage(Base):
    """
    플레이어의 인벤토리(소유 아이템) 정보를 담는 ORM 모델 (storage 테이블)
    """
    __tablename__ = 'storage'

    id = Column(Integer, primary_key=True)
    player_id = Column(String(20), ForeignKey('player.id', ondelete='CASCADE'), nullable=False)
    product_id = Column(Integer, ForeignKey('item.id', ondelete='CASCADE'), nullable=False)
    quantity = Column(Integer, default=1, nullable=False)

    # Relationships
    player = relationship("Player", back_populates="storages")
    item = relationship("Item", back_populates="storages")

    __table_args__ = (
        CheckConstraint('quantity >= 0', name='quantity_positive'),
    )

    def __repr__(self):
        return f"<Storage(player_id='{self.player_id}', product_id={self.product_id}, quantity={self.quantity})>"


class PlayerSkillset(Base):
    """
    플레이어의 스킬셋(장착 아이템) 정보를 담는 ORM 모델 (player_skillset 테이블)
    """
    __tablename__ = 'player_skillset'

    player_id = Column(String(20), ForeignKey('player.id', ondelete='CASCADE'), primary_key=True)
    slot_number = Column(Integer, primary_key=True)
    item_id = Column(Integer, ForeignKey('item.id', ondelete='CASCADE'), nullable=False)
    quantity = Column(Integer, default=1, nullable=False) # quantity column added

    # Relationships
    player = relationship("Player", back_populates="skillsets")
    item = relationship("Item", back_populates="skillsets")

    __table_args__ = (
        CheckConstraint('slot_number BETWEEN 1 AND 6', name='slot_number_1_to_6'),
    )

    def __repr__(self):
        return f"<PlayerSkillset(player_id='{self.player_id}', slot={self.slot_number}, item_id={self.item_id})>"


class Match(Base):
    """
    경기 내용을 담는 ORM 모델 (match 테이블)
    """
    __tablename__ = 'match'

    id = Column(Integer, primary_key=True, autoincrement=True)
    player_id = Column(String(20), ForeignKey('player.id', ondelete='CASCADE'), nullable=False)
    is_winner = Column(Boolean, nullable=False, default=False)
    played_time = Column(Integer, nullable=False, default=0)
    cell_stepping_rank = Column(Integer, nullable=False)
    is_needle_used = Column(Boolean, nullable=False, default=False)
    is_saved_by_shield = Column(Boolean, nullable=False, default=False) # Corrected type and default
    saved_count = Column(Integer, nullable=False, default=0) # Corrected Column definition

    # Relationships
    player = relationship("Player", back_populates="matches")

    __table_args__ = (
        CheckConstraint('cell_stepping_rank >= 1', name='cell_stepping_rank_positive'),
        CheckConstraint('saved_count >= 0', name='saved_count_non_negative'),
    )

    def __repr__(self):
        return f"<Match(id={self.id}, player_id='{self.player_id}', is_winner={self.is_winner})>"


class KillLog(Base):
    """
    킬 로그 정보를 담는 ORM 모델 (kill_log 테이블)
    """
    __tablename__ = 'kill_log'

    id = Column(Integer, primary_key=True, autoincrement=True)
    killer_id = Column(String(20), ForeignKey('player.id', ondelete='CASCADE'), nullable=False)
    dead_id = Column(String(20), ForeignKey('player.id', ondelete='CASCADE'), nullable=False)
    kill_time = Column(DateTime, nullable=False, default=func.now()) # func.now() for CURRENT_TIMESTAMP

    # Relationships
    killer = relationship("Player", foreign_keys=[killer_id], back_populates="killed_by_me")
    dead = relationship("Player", foreign_keys=[dead_id], back_populates="killed_me")

    def __repr__(self):
        return f"<KillLog(id={self.id}, killer_id='{self.killer_id}', dead_id='{self.dead_id}')>"


class RemainingSpins(Base):
    """
    남은 돌림판 횟수 정보를 담는 ORM 모델 (remaining_spins 테이블)
    """
    __tablename__ = 'remaining_spins'

    id = Column(Integer, primary_key=True, autoincrement=True)
    player_id = Column(String(20), ForeignKey('player.id', ondelete='CASCADE'), nullable=False)
    count = Column(Integer, nullable=False, default=0)

    # Relationships
    player = relationship("Player", back_populates="remaining_spins")

    __table_args__ = (
        CheckConstraint('count >= 0', name='remaining_spins_count_non_negative'),
    )

    def __repr__(self):
        return f"<RemainingSpins(id={self.id}, player_id='{self.player_id}', count={self.count})>"


class LoginTimestamp(Base):
    """
    플레이어 로그인 기록을 담는 ORM 모델 (login_timestamp 테이블)
    """
    __tablename__ = 'login_timestamp'

    id = Column(Integer, primary_key=True, autoincrement=True)
    player_id = Column(String(20), ForeignKey('player.id', ondelete='CASCADE'), nullable=False)
    time = Column(DateTime, nullable=False, default=func.now())

    # Relationships
    player = relationship("Player", back_populates="login_timestamps")

    def __repr__(self):
        return f"<LoginTimestamp(id={self.id}, player_id='{self.player_id}', time={self.time})>"
