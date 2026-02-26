import "./Game.css";
import { useParams, useNavigate, replace } from "react-router-dom";
import { useState, useRef, useEffect, useContext } from "react";
import { PlayerContext } from "../App";
import Chat from "../components/Chat";
import SkillSlots from "../components/SkillSlots";
import SlotItem from "../data/SlotItem";
import ItemSlots from "../components/ItemSlots";
import Button from "../components/Button";
import PlayerList from "../components/PlayerList";
import axios from "axios";

const BASE_URL = process.env.REACT_APP_BASE_URL;

const apiUrl = `http://${BASE_URL}`;
const wsUrl = `ws://${BASE_URL}`;

export default function Game() {

    const { game_id } = useParams();

    const navigate = useNavigate();

    const { username } = useContext(PlayerContext);

    // ID
    const idRef = useRef(null);

    // 아이템 정보
    const itemInfo = useRef(null);

    // 어떤 키가 눌려 있는지 추적
    const pressedKeys = useRef(new Set());

    // 게임상태
    const gameStateRef = useRef(null);

    // 플레이어 정보
    const [players, setPlayers] = useState(null);

    // 플레이어 div
    const playerDivRefs = useRef({});

    // 게임판 상태
    const boardRef = useRef(null);

    // 플레이어 스킬셋
    const [items, setItems] = useState({});
    const itemsRef = useRef(items);

    // 선택된 아이템
    const selectedItemRef = useRef('1');

    // 플레이어 생존 여부
    const isAliveRef = useRef(true);

    // 채팅 중인지 여부
    const isChattingRef = useRef(false);

    // 이긴 팀
    const [winnerTeam, setWinnerTeam] = useState(null);

    // 게임 끝난 후 방으로 복귀하는 타임아웃
    const returnTimeout = useRef(null);

    // 게임 복귀 여부
    const returnToRoomRef = useRef(false);

    // 웹소켓
    const [ws, setWs] = useState(null);

    const GAMEBOARD_WIDTH = 800;
    const GAMEBOARD_HEIGHT = 600;
    const GAMEBOARD_SIZE = 15;

    // 마운트 시 플레이어 데이터 제공
    useEffect(() => {

        async function fetchId() {
            // ID 가져오기
            const resId = await axios.get(`/db/players?nickname=${username}`);
            idRef.current = resId.data.id;
        }
        fetchId();

        const socket = new WebSocket(`${wsUrl}/ws/game/${game_id}`);

        // 웹소켓 열리면 초기 플레이어 데이터 제공
        socket.onopen = () => {
            socket.send(JSON.stringify({
                type: "init",
                client_name: username
            }));
        };

        // 서버에서 실시간으로 게임 상태 데이터 받기
        socket.onmessage = (event) => {

            const data = JSON.parse(event.data);

            // 게임 상태 데이터를 받은 경우
            if (data.type === "gamestate") {
                const gamestate = data.payload;
                gameStateRef.current = gamestate;

                // 최초로 받은 메시지면, 클라이언트가 가진 정보도 갱신한다.
                if (!players) {
                    setPlayers(() => Object.keys(gamestate["players"]));

                    // 아이템 업데이트
                    setItems(gamestate["players"][username]["items"]);
                }

                // 좌표 업데이트
                Object.keys(gamestate["players"]).forEach(player => {

                    const position = gamestate["players"][player]["position"];

                    const scaleX = GAMEBOARD_WIDTH / GAMEBOARD_SIZE;
                    const scaleY = GAMEBOARD_HEIGHT / GAMEBOARD_SIZE;

                    const el = playerDivRefs.current[player];
                    if (el) {
                        el.style.left = `${position[0] * scaleX}px`;
                        el.style.top = `${position[1] * scaleY}px`;
                        el.style.zIndex = position[1] * scaleY
                    }
                })

                // 게임판 업데이트
                const board = gamestate["board"];
                boardRef.current = board;

                // 생존 여부 업데이트
                if (!gamestate["players"][username]["is_alive"])
                    isAliveRef.current = false;

                console.log("받음: " + event.data);
            }
            // 아이템 상태 업데이트
            else if (data.type === "items_update") {
                //setItems(data.payload);
            }
            // 돈 추가
            else if (data.type === "money") {
                axios.get(`/db/players/${idRef.current}/money`)
                    .then(res => axios.put(`/db/players/${idRef.current}/money`, { money: res.data.money + data.payload["amount"] }))
            }
            // 플레이어 한 명이 게임 중 나간 경우
            else if (data.type === "player_exit") {
                setPlayers(prev => prev.filter(item => item !== data.client_name))
            }
            // 게임 오버를 받은 경우
            else if (data.type === "game_over") {
                setWinnerTeam(data.payload["winner_team"]);
                returnTimeout.current = setTimeout(() => socket.send(JSON.stringify({ type: "return_to_room", player_name: username })), 5000);                

                // 레벨 상승
                axios.get(`/db/players?player_id=${idRef.current}`)
                    .then(res => axios.put(`/db/players/${idRef.current}/level`, {
                        level: res.data.level + (gameStateRef.current["players"][username]["team"] == data.payload["winner_team"] ? 5 : 2)
                    }));

                // 경기 기록 저장
                axios.post(`/db/matches`, {
                    player_id: idRef.current,
                    is_winner: gameStateRef.current["players"][username]["team"] == data.payload["winner_team"],
                    played_time: Math.floor(Date.now() / 1000),
                    cell_stepping_rank: 1,    // 가짜 데이터
                    is_needle_used: true,    // 가짜 데이터
                    is_saved_by_shield: Math.random() < 0.5,    // 가짜 데이터
                    saved_count: 0
                })
            }
            // 방으로 복귀하라는 메시지를 받은 경우
            else if (data.type === "return_to_room") {
                returnToRoomRef.current = true;

                navigate(`/room/${game_id}`, { replace: true });
            }
        };

        // 키 입력 이벤트 서버로 전송
        function handleKeyDown(e) {

            // 죽었으면 무시
            if (!isAliveRef.current) return;

            // 이미 눌린 키라면 무시
            if (pressedKeys.current.has(e.key)) return;

            pressedKeys.current.add(e.key);

            // 백엔드로 보낼 입력값 찾기 (플레이어 이동, 물폭탄 설치, 아이템 사용)
            if (!isChattingRef.current) {
                let input = null;
                if (e.code === "ArrowLeft") input = { type: "move", player_name: username, payload: { action: "pressed", direction: "left" } };
                if (e.code === "ArrowRight") input = { type: "move", player_name: username, payload: { action: "pressed", direction: "right" } };
                if (e.code === "ArrowUp") input = { type: "move", player_name: username, payload: { action: "pressed", direction: "up" } };
                if (e.code === "ArrowDown") input = { type: "move", player_name: username, payload: { action: "pressed", direction: "down" } };
                if (e.code === "Space") input = { type: "place_bomb", player_name: username, payload: {} };
                if (e.code === "ControlLeft") input = { type: "use_item", player_name: username, payload: { key: selectedItemRef.current } };

                if (input) {
                    socket.send(JSON.stringify(input));
                }
            }

            // 프론트에서 처리할 입력값 찾기 (아이템 선택, 채팅 열기)
            if (e.code.startsWith('Digit')) {
                const number = e.code.slice(5);
                // 1 ~ 6 입력 시 아이템 선택
                if ('1' <= number && number <= '6')
                    selectedItemRef.current = e.code.slice(5);
            }
            if (e.code === "KeyT") isChattingRef.current = true;  // 채팅 시작
            if (e.code === "Escape" || e.code === "Enter") isChattingRef.current = false;  // 채팅 종료
        }

        function handleKeyUp(e) {

            // 죽었으면 무시
            if (!isAliveRef.current) return;

            // 떼면 pressedKeys에서 제거
            pressedKeys.current.delete(e.key);

            let input = null;
            if (e.key === "ArrowLeft") input = { type: "move", player_name: username, payload: { action: "released", direction: "left" } };
            if (e.key === "ArrowRight") input = { type: "move", player_name: username, payload: { action: "released", direction: "right" } };
            if (e.key === "ArrowUp") input = { type: "move", player_name: username, payload: { action: "released", direction: "up" } };
            if (e.key === "ArrowDown") input = { type: "move", player_name: username, payload: { action: "released", direction: "down" } };

            if (input) {
                socket.send(JSON.stringify(input));
            }
        }
        window.addEventListener("keydown", handleKeyDown);
        window.addEventListener("keyup", handleKeyUp);

        setWs(socket);

        // 아이템 정보 DB에서 불러오기
        async function fetchItems() {
            try {
                const resItemInfo = await axios.get(`/db/items`);
                itemInfo.current = resItemInfo["data"]["items"];
                console.log(resItemInfo["data"]["items"]);
            } catch (err) {
                console.error(err);
            }
        }
        fetchItems();

        // 나갈 경우        
        async function handleBeforeUnload() {
            window.removeEventListener("keydown", handleKeyDown);
            window.removeEventListener("keyup", handleKeyUp);

            if (returnTimeout.current) clearTimeout(returnTimeout.current);

            // 언마운트 시 소켓 닫기
            socket.send(JSON.stringify({ type: "player_exit", player_name: username, payload: {} }))
            if (socket) socket.close();

            // 게임 도중 나간 경우, 방에서 탈퇴 처리
            if (!returnToRoomRef.current) {
                fetch(`${apiUrl}/rooms/${game_id}/leave?username=${username}`, {
                    method: "POST"
                });
            }

            // 스킬셋 상태 DB에 저장
            async function saveSkillSlots() {

                // ID 가져오기
                const resId = await axios.get(`/db/players?nickname=${username}`);
                const playerId = resId.data.id;

                const skillslotsToSave = Object.entries(itemsRef.current)
                    .map(([key, item]) => {
                        if (Object.keys(item).length === 0) return null;

                        // 아이템 이름과 일치하는 아이템 ID 찾아오기
                        console.log(Object.keys(item)[0], Object.values(item)[0]);
                        const currentItemInfo = itemInfo.current.find(entry => entry.name === Object.keys(item)[0]);
                        console.log(currentItemInfo);
                        return { slot_number: key, item_id: currentItemInfo.id, quantity: Object.values(item)[0] };
                    }).filter(Boolean);
                console.log(skillslotsToSave);

                axios.put(`/db/players/${playerId}/skillset`, { skillset: skillslotsToSave });
            };
            saveSkillSlots();
        };

        window.addEventListener("beforeunload", handleBeforeUnload);

        return () => {
            window.removeEventListener("beforeunload", handleBeforeUnload);
            if (socket.readyState === WebSocket.OPEN) {
                socket.close();
            }
            handleBeforeUnload();
        };
    }, []);

    useEffect(() => {
        itemsRef.current = items;
    }, [items])

    const handlePlayerExit = () => {
        // 로비로 나가기
        navigate("/", { replace: true });
    }

    // 아이템 슬롯에 넣을 아이템 구성
    const skillItems = Array.from({ length: 6 }, (_, i) => {
        const item = items[String(i + 1)] ?? null;
        if (itemInfo.current && item) {
            const itemName = Object.keys(item)[0]
            const itemCount = item[itemName];
            const currentItemInfo = itemInfo.current.find(entry => entry.name === itemName);
            return new SlotItem(itemName, itemName, currentItemInfo?.image ?? "", currentItemInfo?.description ?? "", itemCount);
        } else
            return null;
    });

    // 승패 여부
    const isWinner = gameStateRef.current && gameStateRef.current["players"][username]["team"] == winnerTeam;

    // 팀 색깔
    const teamColor = ["#FF0000", "#FF8C00", "#FFFF00", "#008000", "#0AC992", "#0000FF", "#4B0082", "#FF3399"]

    return (
        <div className="Game">
            <div className="main-section">
                <div className="gameboard" style={{ width: GAMEBOARD_WIDTH, height: GAMEBOARD_HEIGHT }}>
                    {
                        // 게임판 렌더링
                        boardRef.current?.map((row, rowIndex) => (
                            <div key={rowIndex} className="board-row" style={{ width: GAMEBOARD_WIDTH, height: GAMEBOARD_HEIGHT / GAMEBOARD_SIZE }}>
                                {row.map((cell, cellIndex) => (
                                    <div
                                        key={cellIndex}
                                        className={`board-cell ${cell["type"]}`}
                                        style={{
                                            width: GAMEBOARD_WIDTH / GAMEBOARD_SIZE,
                                            height: GAMEBOARD_HEIGHT / GAMEBOARD_SIZE,
                                            zIndex: rowIndex * GAMEBOARD_HEIGHT / GAMEBOARD_SIZE
                                        }}
                                    ></div>
                                ))}
                            </div>
                        ))
                    }
                    {
                        // 플레이어 렌더링
                        players?.map(player => (
                            <div
                                key={player} // React key로 딕셔너리 key 사용
                                ref={(el) => (playerDivRefs.current[player] = el)}
                                className={
                                    "player " +
                                    (gameStateRef.current?.players[player]?.is_alive ?
                                        (gameStateRef.current?.players[player]?.is_dying ? "dying " :
                                            gameStateRef.current?.players[player]?.is_shielded ? "shielded " : "")
                                        : "dead "
                                    )
                                }
                                style={{
                                    width: GAMEBOARD_WIDTH / GAMEBOARD_SIZE,
                                    height: GAMEBOARD_HEIGHT / GAMEBOARD_SIZE,
                                    backgroundColor: gameStateRef ? teamColor["ABCDEFGH".indexOf(gameStateRef.current["players"][player]["team"])] : "white"
                                }}
                            >
                                <div className="player-name">{player}</div>
                            </div>
                        ))
                    }
                </div>
                <Chat type="hidden" chatroom_id={game_id + "_gamechat"} anchor="Bottom" y={160} width={GAMEBOARD_WIDTH - 40} height={200} />
                <SkillSlots items={skillItems} cellSize={80} />
                <div
                    className="game-start"
                    style={{
                        width: GAMEBOARD_WIDTH,
                        height: GAMEBOARD_HEIGHT
                    }}
                >
                    GAME START!!
                </div>
                <div
                    className={"game-set " + (winnerTeam ? "show" : "")}
                    style={{
                        width: GAMEBOARD_WIDTH,
                        height: GAMEBOARD_HEIGHT
                    }}
                >
                    <div className="outcome " style={{ color: isWinner ? "dodgerblue" : "gray" }}>
                        {isWinner ? "WIN!!" : "LOSE!!"}
                    </div>
                    <div className="player-list">
                        {gameStateRef.current && Object.entries(gameStateRef.current["players"]).map(([name, info]) => (
                            <div key={name} className="player">
                                {name} {info["team"] === winnerTeam ? "WIN!!" : "LOSE!!"} <span className="level">+{info["team"] === winnerTeam ? 5 : 2}레벨</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
            <div className="sub-section">
                <div className="players">
                    <PlayerList players={
                        gameStateRef.current ? Object.entries(gameStateRef.current["players"]).map(([name, info]) => (
                            { nickname: name, level: info["team"] + "팀" }
                        )) : []
                    } />
                </div>
                <div className="info-section">
                    <div className="current-item-title">현재 아이템:</div>
                    <ItemSlots items={[skillItems[Number(selectedItemRef.current) - 1]]} columnCount={1} />
                </div>
                <Button onClick={handlePlayerExit} width={250} height={40} color="#e6270e">나가기</Button>
            </div>
        </div>
    );
}