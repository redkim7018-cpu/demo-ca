import "./Chat.css";
import { useState, useRef, useEffect, useContext } from "react";
import { PlayerContext } from "../App";
import Button from "./Button";

const BASE_URL = process.env.REACT_APP_BASE_URL;

const apiUrl = `http://${BASE_URL}`;
const wsUrl = `ws://${BASE_URL}`;


export default function Chat({
  type = "default", // default, hidden
  chatroom_id = "Chat",
  anchor = "None",
  x = 50,
  y = 50,
  width = 300,
  height = 400,
}) {

  const { username } = useContext(PlayerContext);

  // 웹소켓
  const [ws, setWs] = useState(null);

  // 표시 여부 (hidden일 때에만 사용)
  const [visible, setVisible] = useState(true);

  // 표시 타이머 (hidden일 때에만 사용)
  const timeoutRef = useRef(null);

  // 메시지 목록
  const [messages, setMessages] = useState([]);

  // 채팅 입력칸
  const [input, setInput] = useState("");

  // 채팅 자동 스크롤 용도
  const messagesEndRef = useRef(null);

  // 입력창
  const inputRef = useRef(null);

  useEffect(() => {
    const socket = new WebSocket(`${wsUrl}/ws/chat/${chatroom_id}`);

    socket.onopen = () => {
      socket.send(JSON.stringify({ type: "init", client_name: username }));
    };

    socket.onmessage = (event) => {
      const messageData = JSON.parse(event.data);
      setMessages((prev) => [...prev, messageData]);
    };

    setWs(socket);

    // hidden 타입일 때 채팅창 숨기기
    if (type === "hidden") {
      setVisible(false);
    }

    // 언마운트 시 소켓 닫기
    return () => {
      if (socket) socket.close();
    };
  }, []);

  // 메시지 배열이 바뀔 때
  useEffect(() => {
    if (messagesEndRef.current) {
      // 스크롤 아래로 이동
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });

      if (type === "hidden") {
        // 새 메시지가 들어오면 표시
        setVisible(true);

        // 기존 타이머가 있으면 초기화
        if (timeoutRef.current) clearTimeout(timeoutRef.current);

        // 5초 후 숨김
        timeoutRef.current = setTimeout(() => {
          setVisible(false);
        }, 5000);
      }

      // cleanup
      return () => {
        if (type === "hidden")
          clearTimeout(timeoutRef.current);
      }
    }
  }, [messages]);

  // t키를 누르면 채팅 입력
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "t") {
        e.preventDefault();
        inputRef.current?.focus();
      }
      else if (e.key === "Escape") {
        e.preventDefault();
        inputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const sendMessage = () => {
    if (ws && input.trim() !== "") {
      ws.send(input);
      setInput("");
    }

    // 채팅창이 hidden인 경우 포커스 없애기
    if (type === "hidden")
      inputRef.current?.blur();
  };

  // 채팅창의 전체 디자인을 결정
  let chatboxStyle = { width: width, height: height };
  switch (anchor) {
    default:
    case "None":
      chatboxStyle.position = "relative";
      chatboxStyle.width = width === 0 ? "100%" : width;
      chatboxStyle.height = height === 0 ? "100%" : height;
      break;
    case "TopLeft":
      chatboxStyle.left = x;
      chatboxStyle.top = y;
      break;
    case "TopRight":
      chatboxStyle.right = x;
      chatboxStyle.top = y;
      break;
    case "BottomLeft":
      chatboxStyle.left = x;
      chatboxStyle.bottom = y;
      break;
    case "BottomRight":
      chatboxStyle.right = x;
      chatboxStyle.bottom = y;
      break;
    case "Left":
      chatboxStyle.top = '50%';
      chatboxStyle.transform = 'translateY(-50%)';
      chatboxStyle.left = x;
      break;
    case "Right":
      chatboxStyle.top = '50%';
      chatboxStyle.transform = 'translateY(-50%)';
      chatboxStyle.right = x;
      break;
    case "Top":
      chatboxStyle.left = '50%';
      chatboxStyle.transform = 'translateX(-50%)';
      chatboxStyle.top = y;
      break;
    case "Bottom":
      chatboxStyle.left = '50%';
      chatboxStyle.transform = 'translateX(-50%)';
      chatboxStyle.bottom = y;
      break;
  }

  return (
    <div className={"Chat " + type} style={chatboxStyle}>
      <span className={"title " + type}>{chatroom_id}</span>
      <div className={"messageBox " + type} style={{ opacity: visible ? 1 : 0 }}>
        {messages.map((data, idx) => {
          // hidden 상태면 참가 메시지는 띄우지 않음
          if (type === "hidden" && data.type === "client_join")
            return "";
          else return (
            <div key={idx} className="message_line">
              <span className="player_name">
                {data.client_name}
                {data.type === "chat" && ": "}</span>
              <span className={"message " + data.type}>{data.payload["message"]}</span>
            </div>
          )
        })}
        <div ref={messagesEndRef} /> {/* 스크롤 끝 위치 */}
      </div>
      <div className="input_section">
        <input
          ref={inputRef}
          className={"input " + type}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && sendMessage()}
        />
        <Button className={"submit " + type} onClick={sendMessage} height={30} color="#00ccfa">전송</Button>
      </div>
    </div>
  );
}
