# game.py
# APIRouter 없이 웹소켓으로만 통신할 것이므로, 클래스로 한 데 모아서 나중에 각 room에서 하나씩 생성해 쓸 수 있도록 한다.

import random
from fastapi import WebSocket, WebSocketDisconnect
from starlette.websockets import WebSocketState
from util import WsManager
from typing import Any
from util import log
from model import GameInputData
from datetime import datetime
from web.room import set_is_playing_room
import asyncio
import math
import time


# 게임 모듈입니다.
# 게임의 상태를 관리하고, 1초에 수십 번씩 클라이언트에게 상태를 전송합니다.
class GameManager(WsManager):

    # 대기방의 ID와, main.py의 gamerooms, 그리고 대기방을 삭제하는 함수를 넘겨줍니다.
    def __init__(self, room_name: str, gamerooms, remove_room_ws: callable):

        super().__init__("게임방", room_name, "GAME")

        self.gamerooms = gamerooms
        self.remove_room_ws = remove_room_ws

        # 게임방 초기 데이터
        # 방장 클라이언트가 시작을 누르면 main.py에서 받아서 초기화
        self.SPAWNPOINT = []  # 초기 스폰포인트
        self.GAMEBOARD_SIZE = 15  # 게임보드 한 변의 칸 수
        self.TICK_INTERVAL = 0.02  # 초당 틱 횟수
        self.GAME_OVER = False  # 게임 오버 여부
        self.RETURN_TO_ROOM = False # 대기방 복귀 여부

        # 게임 상태를 담을 리스트를 생성합니다.
        self.gamestate: dict[str, Any] = dict()
        self.gamestate["players"] = dict()

        asyncio.create_task(self.tick_loop())

    # 연결이 끊어진 클라이언트 제거
    async def _disconnect(self, websocket: WebSocket):
        
        name = self.get_name(websocket)
        
        await super()._disconnect(websocket)
        
        await self.__player_exit(GameInputData(type="player_exit", player_name=name, payload={} ))

    # 클라이언트에 게임 세션 제공하는 함수
    async def connect(self, websocket: WebSocket):
        await self._connect(websocket)

        # 클라이언트로부터 메시지를 받는 루프
        async def receive_loop(websocket):
            while websocket.client_state == WebSocketState.CONNECTED:
                data = await websocket.receive_json()  # 클라가 보내는 JSON
                data = GameInputData(**data)
                
                if not self.GAME_OVER:
                    if data.type == "move":
                        self.__set_player_movestate(data)
                    elif data.type == "place_bomb":
                        self.__place_bomb(data)
                    elif data.type == "use_item":
                        await self.__use_item(data, websocket)
                
                if data.type == "player_exit":
                    await self.__player_exit(data)
                elif data.type == "return_to_room":
                    self.RETURN_TO_ROOM = True
                    # 호스트 먼저 복귀
                    if self.gamestate["players"][data.player_name]["is_host"]:
                        await websocket.send_json({ "type": "return_to_room" })
                    # 나머지 복귀
                    await asyncio.sleep(0.5)
                    await self.broadcast(type="return_to_room", client_name="", payload={})
                    set_is_playing_room(self.room_name, False)

        # 루프 실행
        try:
            await receive_loop(websocket)
        except WebSocketDisconnect:
            await self._disconnect(websocket)
        except Exception as e:
            await self._disconnect(websocket)
            print("예기치 못한 예외. 해당 클라이언트 종료 중...", e)

    # 게임 로직을 계산하는 루프
    async def tick_loop(self):
        last_time = datetime.now().timestamp()
        accumulated = 0.0
        fps = 0

        while not self.GAME_OVER:

            now = datetime.now().timestamp()
            frame_time = now - last_time
            last_time = now
            accumulated += frame_time

            # 20ms 틱 단위로 반복
            while accumulated >= self.TICK_INTERVAL:

                # 여기에 플레이어 상태 업데이트, 폭탄, 충돌 처리 등 넣기

                for player_name, player in self.gamestate["players"].items():

                    for corner in self.__get_player_overlapping_cells(*player["position"]):

                        celltype = self.get_board_element(*corner)["type"]

                        # 폭발에 닿은 플레이어가 있으면...
                        if celltype == "burst" and not player["is_shielded"]:
                            player["is_dying"] = True
                        # 아이템에 닿은 플레이어가 있으면...
                        elif not player["is_dying"]:
                            if celltype == "물풍선":
                                player["bomb_limit"] += 1
                                self.set_board_element(corner[0], corner[1], self.create_element(0))
                            elif celltype == "물약":
                                player["strength"] += 1
                                self.set_board_element(corner[0], corner[1], self.create_element(0))
                            elif celltype == "스피드업":
                                if player["speed"] < 0.2:
                                    player["speed"] += 0.03
                                self.set_board_element(corner[0], corner[1], self.create_element(0))
                            elif celltype == "돈":
                                target = next((conn.websocket for conn in self.active_connections if conn.name == player_name), None)
                                if target:
                                    await target.send_json({ "type": "money", "payload": {"amount": 1000}})
                                self.set_board_element(corner[0], corner[1], self.create_element(0))

                    # 플레이어들 위치 업데이트
                    for direction in player["direction"]:
                        if direction == "left":
                            player["position"] = self.__try_move(player_name, -1, 0)
                        elif direction == "right":
                            player["position"] = self.__try_move(player_name, 1, 0)
                        elif direction == "up":
                            player["position"] = self.__try_move(player_name, 0, -1)
                        elif direction == "down":
                            player["position"] = self.__try_move(player_name, 0, 1)

                    # 플레이어 죽어갈 때
                    if player["is_dying"]:
                        player["dying_timer"] -= self.TICK_INTERVAL
                        # 죽음
                        if player["dying_timer"] <= 0:
                            await self.kill(player_name)
                        # 다른 플레이어와의 접촉 확인
                        else:
                            player_x, player_y = player["position"]
                            for other_player_name in self.gamestate["players"]:
                                if other_player_name == player_name:
                                    continue
                                other_x, other_y = self.gamestate["players"][other_player_name]["position"]
                                if abs(player_x - other_x) < 1 and abs(player_y - other_y) < 1:
                                    # 적인지 아군인지 확인
                                    if player["team"] == self.gamestate["players"][other_player_name]["team"]:
                                        player["is_dying"] = False
                                        player["dying_timer"] = 5  # 생존
                                    else:
                                        await self.kill(player_name)
                                        
                    # 플레이어 실드
                    if player["is_shielded"]:
                        player["shield_timer"] -= self.TICK_INTERVAL
                        if player["shield_timer"] <= 0:
                            player["is_shielded"] = False
                            player["shield_timer"] = 3

                # 보드 위 각 요소 순회
                for row in range(self.GAMEBOARD_SIZE):
                    for col in range(self.GAMEBOARD_SIZE):

                        # 폭탄
                        if self.board[row][col]["type"] == "bomb":
                            # 타이머 시간 감소
                            self.board[row][col]["timer"] -= self.TICK_INTERVAL
                            # 폭발
                            if self.board[row][col]["timer"] <= 0:
                                # 폭발시킬 폭탄들의 (x, y) 좌표 모음
                                burst_bombs = [(col, row)]
                                # 폭발이 닿는 블록들 모음
                                blocks = []
                                while len(burst_bombs) > 0:
                                    curr_x, curr_y = burst_bombs.pop(0)
                                    bomb = self.get_board_element(curr_x, curr_y)
                                    strength = bomb["strength"]
                                    placer = bomb["placer"]
                                    
                                    # 폭탄을 놓은 사람의 폭탄 사용 개수 차감
                                    self.gamestate["players"][placer]["bomb_used"] -= 1
                                    
                                    # 사방으로 영역 확대
                                    for dir_x, dir_y in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
                                        # 폭탄 강도만큼
                                        for n in range(1, strength + 1):
                                            new_x = curr_x + dir_x * n
                                            new_y = curr_y + dir_y * n
                                            if (
                                                new_x < 0
                                                or new_x >= self.GAMEBOARD_SIZE
                                                or new_y < 0
                                                or new_y >= self.GAMEBOARD_SIZE
                                            ):
                                                continue
                                            element = self.get_board_element(new_x, new_y)
                                            if element["type"] == "block":
                                                blocks.append((new_x, new_y))
                                                break
                                            elif element["type"] == "bomb":
                                                burst_bombs.append((new_x, new_y))
                                                break
                                            else:
                                                self.set_board_element(new_x, new_y, self.create_element(-2))
                                    self.set_board_element(curr_x, curr_y, self.create_element(-2))
                                # 폭발이 닿았던 블록들도 폭파. 단 확률적으로 아이템 생성
                                for block_x, block_y in blocks:
                                    rand = random.random()
                                    if rand < 0.5:
                                        self.set_board_element(block_x, block_y, self.create_element(-2))
                                    else:
                                        self.set_board_element(block_x, block_y, self.create_element(random.randrange(2,5)))
                            else:
                                for player_name in self.board[row][col]["near_player"]:
                                    # 겹쳤던 플레이어마다 아직도 겹쳐 있는지 확인
                                    player_x, player_y = self.gamestate["players"][player_name]["position"]
                                    if not self.__overlaps(player_x, player_y, col, row):
                                        self.board[row][col]["near_player"].remove(player_name)
                        # 폭발 영역
                        elif self.board[row][col]["type"] == "burst":
                            # 지속 시간 감소
                            self.board[row][col]["timer"] -= self.TICK_INTERVAL
                            if self.board[row][col]["timer"] <= 0:
                                self.board[row][col] = self.create_element(0)

                # 클라이언트에게 보내기 전 죽은 플레이어는 없애기
                await self.__broadcast_gamestate()

                fps += 1
                accumulated -= self.TICK_INTERVAL

            # 다른 코루틴이 실행될 수 있게 잠깐 대기
            await asyncio.sleep(self.TICK_INTERVAL / 2)

    # 서버에서 클라이언트로 데이터를 보내는 함수
    async def __broadcast_gamestate(self):

        # 게임판을 gamestate에 추가
        self.gamestate["board"] = self.board

        # 보내기
        data = {"type": "gamestate", "payload": self.gamestate}
        await asyncio.gather(
            *[conn.websocket.send_json(data) for conn in self.active_connections], return_exceptions=True
        )

    @staticmethod
    def create_element(i: str | int, **argv):
        if i == 1:
            return {"type": "block"}
        elif i == -1:
            return {"type": "bomb", **argv, "timer": 3}
        elif i == -2:
            return {"type": "burst", "timer": 0.5}
        elif i == 2:
            return {"type": "물풍선"}
        elif i == 3:
            return {"type": "스피드업"}
        elif i == 4:
            return {"type": "물약"}
        elif i == 10:
            return {"type": "돈"}
        else:
            return {"type": "empty"}

    def get_board_element(self, x, y):
        return self.board[y][x]

    def set_board_element(self, x, y, element):
        self.board[y][x] = element

    # 이동 입력 신호 처리
    def __set_player_movestate(self, data: GameInputData):
        if data.payload["action"] == "pressed":
            self.gamestate["players"][data.player_name]["direction"].append(data.payload["direction"])
        elif data.payload["action"] == "released":
            self.gamestate["players"][data.player_name]["direction"].remove(data.payload["direction"])

    def __try_move(self, player_name: str, dx: float, dy: float):

        player = self.gamestate["players"][player_name]
        x, y = player["position"]
        speed = 0.005 if player["is_dying"] else player["speed"]

        # 이동 거리를 작은 단위로 나눔
        step_speed = 0.05
        steps = int(speed / step_speed) if speed > step_speed else 1
        step_dx = dx * speed / steps
        step_dy = dy * speed / steps

        # X 이동 시도
        for i in range(steps):
            new_x = x + step_dx
            if not self.__collides(player_name, new_x, y):
                x = new_x
            else:
                break
        # Y 이동 시도
        for i in range(steps):
            new_y = y + step_dy
            if not self.__collides(player_name, x, new_y):
                y = new_y
            else:
                break

        return [round(x, 3), round(y, 3)]

    def __collides(self, player_name: str, x: float, y: float):
        cells = self.__get_player_overlapping_cells(x, y)
        for col, row in cells:
            if (
                row < 0
                or row >= self.GAMEBOARD_SIZE
                or col < 0
                or col >= self.GAMEBOARD_SIZE
                or self.board[row][col]["type"] == "block"  # 블럭을 만날 경우
                or (
                    self.board[row][col]["type"] == "bomb" and player_name not in self.board[row][col]["near_player"]
                )  # 물폭탄과 만난 경우
            ):
                return True
        return False

    def __overlaps(self, x: float, y: float, cell_x: int, cell_y: int):
        cells = self.__get_player_overlapping_cells(x, y)
        for col, row in cells:
            if col == cell_x and row == cell_y:
                return True
        return False

    def __get_player_overlapping_cells(self, x, y):
        hitbox_size = 0.7
        gap = (1 - hitbox_size) / 2
        corners = [
            (x + gap, y + gap),
            (x + hitbox_size + gap, y + gap),
            (x + gap, y + hitbox_size + gap),
            (x + hitbox_size + gap, y + hitbox_size + gap),
        ]

        cells = []
        error = 0.001

        # 왼쪽 위 모서리
        cx, cy = corners[0]
        col = math.floor(cx)
        row = math.floor(cy)
        cells.append([col, row])

        # 오른쪽 위 모서리
        cx, cy = corners[1]
        col = math.floor(cx) if cx - math.floor(cx) > error else math.floor(cx) - 1
        row = math.floor(cy)
        cells.append([col, row])

        # 왼쪽 아래 모서리
        cx, cy = corners[2]
        col = math.floor(cx)
        row = math.floor(cy) if cy - math.floor(cy) > error else math.floor(cy) - 1
        cells.append([col, row])

        # 오른쪽 아래 모서리
        cx, cy = corners[3]
        col = math.floor(cx) if cx - math.floor(cx) > error else math.floor(cx) - 1
        row = math.floor(cy) if cy - math.floor(cy) > error else math.floor(cy) - 1
        cells.append([col, row])

        return cells

    # 폭탄을 설치했을 때
    def __place_bomb(self, data: GameInputData):

        player = self.gamestate["players"][data.player_name]

        # 플레이어가 폭탄을 놓을 수 있는 상태인지 확인
        if player["is_dying"] or player["bomb_used"] >= player["bomb_limit"]:
            return

        # 폭탄을 놓은 위치 구하기
        position = self.gamestate["players"][data.player_name]["position"]
        x = math.floor(position[0] + 0.5)
        y = math.floor(position[1] + 0.5)
        
        # 해당 자리가 비어 있지 않으면 못 놓음
        if self.get_board_element(x, y)["type"] == "bomb":
            return

        # 현재 폭탄에 누가 겹쳐 있는지 찾아내기
        near_player = []
        for player_name in self.gamestate["players"]:
            player_position = self.gamestate["players"][player_name]["position"]
            if self.__overlaps(player_position[0], player_position[1], x, y):
                near_player.append(player_name)

        self.set_board_element(
            x,
            y,
            GameManager.create_element(
                -1, 
                near_player=near_player, 
                strength=self.gamestate["players"][data.player_name]["strength"],
                placer=data.player_name
            ),
        )
        
        player["bomb_used"] += 1

    # 아이템 사용 키를 눌렀을 때
    async def __use_item(self, data: GameInputData, websocket: WebSocket):

        player = self.gamestate["players"][data.player_name]

        items = player["items"]
        key = data.payload["key"]
        selected = items[key]

        # 아이템 슬롯이 비어 있으면 그냥 무시
        if not selected:
            return

        item = list(selected.keys())[0]     # 아이템 이름
        count = list(selected.values())[0]  # 아이템 개수

        # 아이템 효과 발동
        isItemUsed = True
        if item == "물풍선":
            if player["is_dying"]:  # 죽어가는 중이면 못 씀
                isItemUsed = False
            else:
                player["bomb_limit"] += 1
        elif item == "바늘":
            if player["is_dying"]:
                player["is_dying"] = False
                player["dying_timer"] = 5  # 생존
            else:
                isItemUsed = False
        elif item == "실드":
            if player["is_dying"]:  # 죽어가는 중이면 못 씀
                isItemUsed = False
            else:
                player["is_shielded"] = True
                player["dying_timer"] = 3  # 생존
        elif item == "스피드업":
            if player["is_dying"] or player["speed"] >= 0.2:  # 죽어가는 중이거나 너무 빠르면 못 씀
                isItemUsed = False
            else:
                player["speed"] += 0.03
        elif item == "물약":
            if player["is_dying"]:  # 죽어가는 중이면 못 씀
                isItemUsed = False
            else:
                player["strength"] += 1

        # 아이템 사용이 완료된 경우
        if isItemUsed:
            count -= 1
            items[key] = { item: count } if count > 0 else {}
            
            print(items)
            
            # 프론트 아이템 상태 업데이트
            await websocket.send_json({ "type": "items_update", "payload": items })
        

    # 플레이어 사망
    async def kill(self, player_name: str):

        player = self.gamestate["players"][player_name]
        player["is_alive"] = False
        player["direction"] = []

        # 살아남은 팀 확인
        await self.check_survivors()

    # 게임 도중 플레이어 나감
    async def __player_exit(self, data: GameInputData):
        
        # 플레이어 정보 삭제
        if data.player_name in self.gamestate["players"]:
            del self.gamestate["players"][data.player_name]

        # 전체 클라이언트에게 알림
        await self.broadcast(type="player_exit", client_name=data.player_name, payload={})
        
        # 살아남은 팀 확인
        await self.check_survivors()

    # 살아남은 팀 확인
    async def check_survivors(self):
        teams_left = set()
        players_left = []
        for player_name, player in self.gamestate["players"].items():
            if player["is_alive"]:
                teams_left.add(player["team"])
                players_left.append(player_name)

        # 1개의 팀만 남아있다면 그 팀이 승리
        if len(teams_left) <= 1:
            await self.game_set(teams_left.pop() if len(teams_left) == 1 else "", players_left)

    # 게임 승패 결정
    async def game_set(self, winning_team: str, winners: list[str]):
        
        self.GAME_OVER = True

        # 복귀 명령이 없는데도 아무도 없다면 중간에 모두 나간 것이므로 대기방도 삭제
        if winning_team == "" and not self.RETURN_TO_ROOM:
            await self.remove_room_ws()
        else:
            # 있다면 승부 표시
            await self.broadcast(
                type="game_over", client_name="", payload={"winner_team": winning_team, "winners": winners}
            )
        
        # 게임방 삭제
        if self.room_name in self.gamerooms:
            del self.gamerooms[self.room_name]
        del self
