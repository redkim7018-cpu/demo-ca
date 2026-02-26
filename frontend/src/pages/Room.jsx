import "./Room.css";
import Chat from "../components/Chat";
import { useNavigate, useParams } from "react-router-dom";
import { useContext, useEffect, useState, useRef } from "react";
import { PlayerContext } from "../App";
import Footer from "../components/Footer";
import Button from "../components/Button";
import PlayerCard from "../components/PlayerCard";
import axios from "axios";

const BASE_URL = process.env.REACT_APP_BASE_URL;

const apiUrl = `http://${BASE_URL}`;
const wsUrl = `ws://${BASE_URL}`;

export default function Room() {

    const { room_id } = useParams();

    const { username } = useContext(PlayerContext);

    const navigate = useNavigate();

    // 웹소켓
    const [ws, setWs] = useState(null);

    // 플레이어 목록
    const [players, setPlayers] = useState({});

    // 방장 여부
    const [isHost, setIsHost] = useState(false);

    // 준비 여부
    const [isReady, setIsReady] = useState(false);

    // 모든 플레이어 준비 여부 (방장 전용)
    const [allReady, setAllReady] = useState(false);

    // 게임 시작 여부
    const isGameStartedRef = useRef(false);

    useEffect(() => {
        // 웹소켓을 연결한다.
        const socket = new WebSocket(`${wsUrl}/ws/rooms/${room_id}`);

        socket.onopen = () => {
            socket.send(JSON.stringify({ type: "init", client_name: username }));

            // 기본값 A 팀으로 설정 후 방 전체에 알림
            socket.send(JSON.stringify({ type: "team_select", client_name: username, payload: { team: 'A' } }));
        };

        socket.onmessage = (event) => {

            const data = JSON.parse(event.data);

            // 방장으로 선정
            if (data.type === "host") {
                setIsHost(true);
                setIsReady(true);   // 방장은 기본적으로 준비 상태
            }
            // 모든 플레이어 정보 수신
            else if (data.type === "get_player_info") {
                setPlayers(data.payload);
                console.log(data.payload);
            }
            // (방장 전용) 모든 플레이어가 준비되었는지 여부
            else if (data.type === "all_ready") {
                setAllReady(data.payload);
            }
            // 게임 초기화 완료 메시지 수신 시, 게임으로 이동
            else if (data.type === "start") {
                isGameStartedRef.current = true;
                navigate(`/game/${room_id}`, { replace: true });
            }
        };

        setWs(socket);

        // 언마운트 시 소켓 닫기
        async function handleBeforeUnload() {
            if (socket) socket.close();
            if (!isGameStartedRef.current) {
                try {
                    await fetch(`${apiUrl}/rooms/${room_id}/leave?username=${username}`, {
                        method: "POST"
                    });
                }
                catch (e) {
                    return;
                }
            }
        }

        window.addEventListener("beforeunload", handleBeforeUnload);

        return () => {
            window.removeEventListener("beforeunload", handleBeforeUnload);
            if (socket.readyState === WebSocket.OPEN) {
                socket.close();
            }
            handleBeforeUnload();
        };
    }, []);


    // 팀 버튼을 눌렀을 때
    function onClickTeam(e) {
        ws.send(JSON.stringify({ type: "team_select", client_name: username, payload: { team: e.currentTarget.name } }));
    }


    // 시작 버튼을 눌렀을 때
    async function onClickStart() {

        // 방장이 아닌 경우 준비/준비해제 토글
        if (!isHost) {
            setIsReady(prev => !prev);
            ws.send(JSON.stringify({ type: "ready", client_name: username, payload: { ready: !isReady } }));    // setIsReady 비동기 특성 때문에 !isReady로 보낸다.
            return;
        }
        // 방장인 경우 게임 초기화 데이터를 보낸다.
        else {

            // 전부 같은 팀이면 시작을 못 한다.
            if (new Set(Object.values(players).map(p => p.team)).size === 1) {
                alert("팀은 2개 이상이어야 합니다.")
                return;
            }

            // 플레이어 정보에 각 플레이어별 스킬셋 정보를 추가한다. (병렬 처리)
            await Promise.all(
                Object.entries(players).map(async ([key, value]) => {
                    // ID 가져오기
                    const resId = await axios.get(`/db/players?nickname=${key}`);
                    const playerId = resId.data.id;

                    // 해당 ID 스킬셋 가져오기
                    const resSkillslots = await axios.get(`/db/players/${playerId}/skillset`);
                    const skillslots = { 1: {}, 2: {}, 3: {}, 4: {}, 5: {}, 6: {} };
                    resSkillslots["data"].forEach(entry => {
                        const itemInfo = entry["item"];
                        skillslots[entry["slot_number"]] = { [itemInfo["name"]]: entry["quantity"] };
                    });

                    // 저장
                    players[key]["items"] = skillslots;
                })
            );

            const response = await fetch(`${apiUrl}/game_init/${room_id}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({

                    // 맵 종류
                    map: "basic",
                    // 플레이어 정보
                    players: players,
                    // 스폰 위치
                    spawnpoints: [
                        [0, 0],
                        [14, 14],
                        [14, 0],
                        [0, 14],
                        [7, 0],
                        [7, 14],
                        [0, 7],
                        [14, 7],
                    ],
                    board: [
                        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                        [0, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0],
                        [0, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 0],
                        [0, 1, 1, 0, 1, 1, 1, 10, 1, 1, 1, 0, 1, 1, 0],
                        [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0],
                        [0, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 0],
                        [0, 0, 0, 1, 1, 10, 0, 1, 1, 10, 0, 1, 1, 0, 0],
                        [0, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 0],
                        [0, 0, 0, 1, 1, 10, 0, 1, 1, 10, 0, 1, 1, 0, 0],
                        [0, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 0],
                        [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0],
                        [0, 1, 1, 0, 1, 1, 1, 10, 1, 1, 1, 0, 1, 1, 0],
                        [0, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 0],
                        [0, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0],
                        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
                    ]
                })
            });

            if (!response.ok) throw new Error("게임 생성 실패");
        }
    };


    // 소켓이 존재해야 접속이 된 것이므로 그때까지는 아무것도 띄우지 않는다.
    if (!ws) return <div className="Room">로딩중...</div>;

    // 플레이어 카드
    const playerEntries = Object.entries(players);
    const playerCards = Array.from({ length: 8 }, (_, i) => (playerEntries[i] || null));

    // 팀 색
    const teamColor = ["#FF0000", "#FF8C00", "#FFFF00", "#008000", "#0AC992", "#0000FF", "#4B0082", "#FF3399"]

    return (
        <div className="Room">
            <div className="contents">
                <div className="main-section">
                    <div className="player-list">
                        {
                            // 플레이어
                            playerCards.map((card, idx) => {
                                if (card) {
                                    const name = card[0];
                                    const info = card[1];
                                    return (
                                        <div key={name} className={"player " + name} onClick={onClickTeam}>
                                            <PlayerCard
                                                key={name}
                                                image="/public_assets/bomb.png"
                                                nickname={name}
                                                nicknameColor={teamColor["ABCDEFGH".indexOf(info["team"])]}
                                                state={info["isHost"] ? "방    장" : "준    비"}
                                                stateColor={info["isHost"] ? "#19d1ffff" : info["isReady"] ? "#FF8C00" : "#5a5a5aff"}
                                            />
                                        </div>
                                    )
                                }
                                else return <div key={idx} className="player empty"></div>;
                            })
                        }
                    </div>
                    <Chat chatroom_id={room_id} title={room_id} username={username} width={0} height={250} />
                </div>
                <div className="sub-section">
                    <span className="team-list-title">팀 선택</span>
                    <div className="team-list">
                        {
                            ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((team, idx) =>
                                <Button
                                    key={team}
                                    className={"team " + team}
                                    name={team}
                                    onClick={onClickTeam}
                                    color={teamColor[idx]}>
                                    {team}
                                </Button>
                            )
                        }
                    </div>
                    <Button
                        disabled={isHost && !allReady}
                        onClick={onClickStart}
                        width={200}
                        height={200}
                        color={isHost ? "#ff8c19" : isReady ? "#3ee038" : "#00ccfa"}
                    >{isHost ? "시작" : isReady ? "해제" : "준비"}</Button>
                    <Button onClick={() => navigate("/", { replace: true })} width={200} height={40} color="#e6270e">뒤로가기</Button>
                </div>
            </div>
            <Footer />
        </div>
    );
}