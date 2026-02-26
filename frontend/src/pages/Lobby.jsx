import { useEffect, useState, useContext } from "react";
import { useNavigate } from "react-router-dom";
import "./Lobby.css";
import { PlayerContext } from "../App";
import Button from "../components/Button";
import Footer from "../components/Footer";
import Chat from "../components/Chat";
import PlayerList from "../components/PlayerList";
import RoomCard from "../components/RoomCard";
import axios from "axios";

const BASE_URL = process.env.REACT_APP_BASE_URL;

const apiUrl = `http://${BASE_URL}`;
const wsUrl = `ws://${BASE_URL}`;

// 백엔드에 요청하여 방을 생성하고, 생성된 방의 정보를 받아옵니다.
async function createRoom(name) {
  const response = await fetch(`${apiUrl}/rooms`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (!response.ok) throw new Error("방 생성 실패");
  return response.json();
}

export default function Lobby() {

  const { username } = useContext(PlayerContext);

  const [ws, setWs] = useState(null);

  const [rooms, setRooms] = useState([]);

  const navigate = useNavigate();

  // 랭킹 정보
  const [ranking, setRanking] = useState(null);

  // 백엔드에 요청하여 방 목록 불러오기
  async function fetchRooms() {
    const res = await fetch(`${apiUrl}/rooms`);
    const data = await res.json();
    setRooms(data);
    return data;
  }

  useEffect(() => {

    const socket = new WebSocket(`${wsUrl}/ws/lobby`);

    socket.onopen = () => {
      socket.send(JSON.stringify({ type: "init", client_name: username }));
    };

    socket.onmessage = (event) => {
      const messageData = JSON.parse(event.data);
      if (messageData["type"] === "fetch_rooms") {
        fetchRooms();
      }
    };

    setWs(socket);

    // 랭킹
    axios.get("/db/players/ranking")
      .then(res => setRanking(res["data"]["ranking"]))
      .catch(err => console.error(err));

    // 방 목록 주기적으로 불러오기
    fetchRooms();
    let timer = setInterval(() => {
      fetchRooms();
    }, 3000);

    // 언마운트 시 소켓 닫기
    return () => {
      if (socket) socket.close();
      clearInterval(timer);
    };

  }, []);

  // 방만들기 버튼을 눌렀을 때
  async function onClickCreateRoom() {

    // 방 이름 입력
    const room_name = prompt("방 이름을 입력하세요", `방 ${rooms.length + 1}`);

    if (!room_name) return;

    // 방 생성
    const roomInfo = await createRoom(room_name);

    // 백엔드에 알려서 로비 인원들의 방 목록 갱신
    ws.send(JSON.stringify({ type: "fetch_rooms" }));

    // 방 참가
    onClickRoom(roomInfo.id);
  }

  // 방을 눌렀을 때
  async function onClickRoom(id) {

    // 백엔드에 요청하여 방 참가
    const res = await fetch(`${apiUrl}/rooms/${id}/join?username=${username}`, {
      method: "POST",
    });

    if (!res.ok) {
      const data = await res.json();  // <- 여기서 detail 읽기
      alert(data.detail);
      return false;
    }
    else {
      navigate(`/room/${id}`, { replace: true });
      return true;
    }
  }

  // 랜덤 방 참가
  const onClickQuickStart = async () => {

    const currentRooms = await fetchRooms();

    const availableRooms = currentRooms.filter(room => !room.is_playing && room.members.length < 8);

    if (availableRooms.length === 0) {
      alert("참가 가능한 방이 없습니다.");
      return;
    }

    const i = Math.floor(Math.random() * availableRooms.length);
    onClickRoom(availableRooms[i].id);
  }

  return (
    <div className="Lobby">
      <div className="contents">
        <div className="rank">
          <PlayerList isRanked={true} players={
            ranking ? ranking : []
          } />
        </div>
        <div className="main-section">
          <div className="header">
            <div className="profile">
              {username}님 환영합니다.
            </div>
            <Button onClick={onClickCreateRoom} width={200} height={100}>방만들기</Button>
            <Button onClick={onClickQuickStart} width={200} height={100}>바로시작</Button>
          </div>
          <div className="room-list">
            {rooms.map((room, idx) => (
              <RoomCard key={idx} roomTitle={room.name} roomID={idx} currentPeople={room["members"].length} onClickJoin={() => onClickRoom(room.id)} />
            ))}
            <div className="no-rooms" style={{display: rooms.length > 0 ? "none" : "flex"}}>
              생성된 방이 없습니다.
            </div>
          </div>
          <Chat chatroom_id="lobby" width={0} height={300} />
        </div>
      </div>
      <Footer/>
      
    </div>
  );
}