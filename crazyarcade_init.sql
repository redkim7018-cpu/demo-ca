-- =================================================================
--  기존 테이블 삭제 (외래 키 제약조건 때문에 순서가 중요)
-- =================================================================
USE crazyarcade;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS player_skillset;
DROP TABLE IF EXISTS storage;
DROP TABLE IF EXISTS player;
DROP TABLE IF EXISTS item;
DROP TABLE IF EXISTS `match`;
DROP TABLE IF EXISTS kill_log;
DROP TABLE IF EXISTS remaining_spins;
DROP TABLE IF EXISTS login_timestamp;
SET FOREIGN_KEY_CHECKS = 1;


-- =================================================================
--  테이블 생성
-- =================================================================

-- 아이템 정보
CREATE TABLE item(
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL,
    description VARCHAR(256),
    price INTEGER,
    image VARCHAR(256),
    CHECK (price >= 0)
);

-- 회원 정보
CREATE TABLE player(
    id VARCHAR(20) PRIMARY KEY,
    pw VARCHAR(255) NOT NULL,
    nickname VARCHAR(50) NOT NULL UNIQUE,
    level INTEGER DEFAULT 1,
    exp INTEGER NOT NULL DEFAULT 0,
    win_rate FLOAT,
    money INTEGER NOT NULL DEFAULT 0 CHECK (money >= 0)
);

-- 인벤토리 정보 (플레이어가 소유한 모든 아이템)
CREATE TABLE storage(
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    player_id VARCHAR(20) NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER,
    FOREIGN KEY (player_id) REFERENCES player(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES item(id) ON DELETE CASCADE,
    CHECK (quantity >= 0)
);

-- 스킬셋 정보 (플레이어가 1~6번 슬롯에 장착한 아이템)
CREATE TABLE player_skillset (
    player_id VARCHAR(20) NOT NULL,
    slot_number INTEGER NOT NULL,
    item_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1, -- quantity column added
    PRIMARY KEY (player_id, slot_number),
    FOREIGN KEY (player_id) REFERENCES player(id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES item(id) ON DELETE CASCADE,
    CHECK (slot_number BETWEEN 1 AND 6)
);

-- 경기 내용
CREATE TABLE `match` (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    player_id VARCHAR(20) NOT NULL,
    is_winner BOOLEAN NOT NULL DEFAULT FALSE,
    played_time INTEGER NOT NULL DEFAULT 0,
    cell_stepping_rank INTEGER NOT NULL CHECK (cell_stepping_rank >= 1),
    is_needle_used BOOLEAN NOT NULL DEFAULT FALSE,
    is_saved_by_shield BOOLEAN NOT NULL DEFAULT FALSE,
    saved_count INTEGER NOT NULL DEFAULT 0 CHECK (saved_count >= 0),
    FOREIGN KEY (player_id) REFERENCES player(id) ON DELETE CASCADE
);

-- 킬 로그 정보
CREATE TABLE kill_log (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    killer_id VARCHAR(20) NOT NULL,
    dead_id VARCHAR(20) NOT NULL,
    kill_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (killer_id) REFERENCES player(id) ON DELETE CASCADE,
    FOREIGN KEY (dead_id) REFERENCES player(id) ON DELETE CASCADE
);

-- 남은 돌림판 횟수
CREATE TABLE remaining_spins (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    player_id VARCHAR(20) NOT NULL,
    count INTEGER NOT NULL DEFAULT 0 CHECK (count >= 0),
    FOREIGN KEY (player_id) REFERENCES player(id) ON DELETE CASCADE
);

-- 로그인 기록
CREATE TABLE login_timestamp (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    player_id VARCHAR(20) NOT NULL,
    time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (player_id) REFERENCES player(id) ON DELETE CASCADE
);


-- =================================================================
--  가짜 데이터 추가
-- =================================================================

-- 아이템 추가 (id는 1부터 자동 증가)
INSERT INTO item (name, description, price, image) VALUES
('물풍선', '물풍선 개수를 늘립니다.', 100, "/public_assets/bomb.png"),
('바늘', '물풍선에 갇혔을 때 빠져나옵니다.', 500, "/public_assets/needle.png"),
('실드', '물풍선의 폭발에 닿아도 죽지 않도록 방어합니다.', 800, "/public_assets/shield.png"),
('스피드업', '이동 속도가 증가합니다.', 300, "/public_assets/speed.png");
INSERT INTO item(name, description, price, image) VALUES ('물약', '물풍선의 세기가 증가합니다', 500, "/public_assets/potion.png");

-- 플레이어 추가
-- 참고: 실제 애플리케이션에서는 비밀번호를 반드시 해싱하여 저장해야 합니다.
INSERT INTO player (id, pw, nickname, money, level) VALUES
('user1', 'pw1', '초보', 1000, 634),
('user2', 'pw2', '고수', 5000, 248),
('user3', 'pw3', '크아왕', 10000, 3);
UPDATE player SET pw='user1' WHERE id='user1';
UPDATE player SET pw='user2' WHERE id='user2';
UPDATE player SET pw='user3' WHERE id='user3';

-- 플레이어 인벤토리(storage)에 아이템 추가
-- '초보'는 물풍선 10개, 바늘 1개 소유
INSERT INTO storage (player_id, product_id, quantity) VALUES
('user1', 3, 10), -- 실드 (item.id = 3)
('user1', 2, 7);  -- 바늘 (item.id = 2)

-- '고수'는 모든 아이템 5개씩 소유
INSERT INTO storage (player_id, product_id, quantity) VALUES
('user2', 1, 5), -- 물풍선
('user2', 2, 5), -- 바늘
('user2', 3, 5), -- 실드
('user2', 4, 5); -- 스피드업

-- 플레이어 스킬셋(장착 아이템) 설정
-- '초보'는 1번 슬롯에 물풍선 장착
INSERT INTO player_skillset (player_id, slot_number, item_id) VALUES
('user1', 1, 1);

-- '고수'는 1번-물풍선, 2번-바늘, 3번-실드 장착
INSERT INTO player_skillset (player_id, slot_number, item_id) VALUES
('user2', 1, 1),
('user2', 2, 2),
('user2', 3, 3);


-- 경기 내용 (match) 추가
INSERT INTO `match` (player_id, is_winner, played_time, cell_stepping_rank, is_needle_used, is_saved_by_shield, saved_count) VALUES
('user1', TRUE, 120, 1, FALSE, FALSE, 0),
('user1', FALSE, 180, 2, TRUE, FALSE, 0),
('user2', TRUE, 90, 1, FALSE, TRUE, 1),
('user2', TRUE, 150, 1, TRUE, FALSE, 0),
('user3', FALSE, 240, 3, FALSE, FALSE, 0),
('user3', TRUE, 100, 1, FALSE, TRUE, 2);


-- 킬 로그 (kill_log) 추가
INSERT INTO kill_log (killer_id, dead_id, kill_time) VALUES
('user1', 'user2', '2023-01-01 10:00:00'),
('user2', 'user1', '2023-01-01 10:05:00'),
('user1', 'user3', '2023-01-01 10:10:00'),
('user3', 'user2', '2023-01-01 10:15:00'),
('user2', 'user3', '2023-01-01 10:20:00');

-- 남은 돌림판 횟수 (remaining_spins) 추가
INSERT INTO remaining_spins (player_id, count) VALUES
('user1', 2),
('user2', 0),
('user3', 5);

-- 로그인 기록 (login_timestamp) 추가
INSERT INTO login_timestamp (player_id, time) VALUES
('user1', '2023-01-10 14:30:00'),
('user2', '2023-01-11 09:00:00'),
('user3', '2023-01-11 18:45:00'),
('user1', '2023-01-12 11:20:00'),
('user2', '2023-01-12 13:00:00'),
('user3', '2023-01-12 20:00:00'),
('user1', '2023-01-13 08:10:00'),
('user2', '2023-01-13 17:30:00'),
('user3', '2023-01-14 10:00:00');
