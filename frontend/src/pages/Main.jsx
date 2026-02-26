import Window from "../components/Window";
import Button from "../components/Button";
import "./Main.css";
import { useState, useRef, useContext } from "react";
import { PlayerContext } from "../App";
import axios from "axios";

const Main = () => {

  const { setUsername } = useContext(PlayerContext);

  const [newID, setNewID] = useState(false);

  const isNewIDOkayRef = useRef(false);

  const inputIDRef = useRef("");
  const inputPWRef = useRef("");
  const inputNewIDRef = useRef("");
  const inputNewPWRef = useRef("");
  const inputNewPWRepeatRef = useRef("");
  const inputNewNicknameRef = useRef("");

  const [isLoggingIn, setIsLoggingIn] = useState(false);

  /*보안 경고: 원래는 비밀번호를 직접 반환하는 대신 토큰을 발급하는 방식으로 구현해야 함.*/
  const handleLogin = async () => {

    // 칸 다 입력했는지 확인
    if (inputIDRef.current.value.toString() === "" || inputPWRef.current.value.toString() === "") {
      alert("입력란을 채워주세요.");
      return;
    }

    // ID 확인
    let player;
    try {
      player = await axios.get(`/db/players?player_id=${inputIDRef.current.value.toString()}`);
    }
    catch (e) {
      alert("아이디를 다시 입력해주세요.");
      return;
    }

    // 비번 확인
    try {
      const pw = await axios.post(`/db/players/${inputIDRef.current.value.toString()}/password`, { pw: inputPWRef.current.value.toString() });
      if (pw.data.verified) {
        // 로그인
        setIsLoggingIn(true);
        await axios.get(`/db/players/${inputIDRef.current.value.toString()}/spins`)
          .then(res => axios.put(`/db/players/${inputIDRef.current.value.toString()}/spins`, { count: res.data.count + 3 }));
        setUsername(player.data.nickname);
      }
    } catch (e) {
      alert("비밀번호가 일치하지 않습니다.");
    }
  };

  const handleCheckID = async () => {
    // 칸 다 입력했는지 확인
    if (inputNewIDRef.current.value.toString() === "") {
      alert("입력란을 채워주세요.");
      return;
    }

    // ID 확인
    try {
      await axios.get(`/db/players?player_id=${inputNewIDRef.current.value.toString()}`);
    }
    catch (e) {
      if (inputNewIDRef.current.value.toString().length > 20) {
        alert("아이디는 20자 내로 만들어주세요.");
      } else {
        alert("해당 ID는 사용 가능합니다.");
        isNewIDOkayRef.current = true;
      }
      return;
    }

    alert("이미 사용중인 ID입니다.")
  }

  const handleCreateID = async () => {

    // 칸 다 입력했는지 확인
    if (inputNewIDRef.current.value.toString() === "" || inputNewPWRef.current.value.toString() === "" || inputNewPWRepeatRef.current.value.toString() === "" || inputNewNicknameRef.current.value.toString() === "") {
      alert("입력란을 채워주세요.");
      return;
    }

    // 아이디 유효한지 확인
    if (!(isNewIDOkayRef.current)) {
      alert("아이디를 먼저 확인해주세요.")
      return;
    }

    // 비번 잘 입력했는지 확인
    if (inputNewPWRef.current.value.toString() !== inputNewPWRepeatRef.current.value.toString()) {
      alert("비밀번호를 정확히 입력해 주세요.");
      return;
    }
    if (inputNewPWRef.current.value.toString().length > 255 || inputNewPWRef.current.value.toString().length < 4) {
      alert("비밀번호는 4~255자 내로 만들어주세요.");
      return;
    }

    // 닉네임 유효한지 확인
    try {
      await axios.get(`/db/players?nickname=${inputNewNicknameRef.current.value.toString()}`);
    }
    catch (e) {
      if (inputNewNicknameRef.current.value.toString().length > 50) {
        alert("닉네임은 50자 내로 만들어주세요.");
        return;
      }
      else {
        // 로그인
        setIsLoggingIn(true);

        // ID 생성
        const body = {
          id: inputNewIDRef.current.value.toString(),
          pw: inputNewPWRef.current.value.toString(),
          nickname: inputNewNicknameRef.current.value.toString()
        }

        // 데이터 초기화
        await axios.post(`/db/players`, body);
        await axios.put(`/db/players/${inputNewIDRef.current.value.toString()}/money`, { money: 10000 });
        await axios.post(`/db/players/${inputNewIDRef.current.value.toString()}/spins`, { count: 3 });
        setUsername(inputNewNicknameRef.current.value.toString().toString());
        return;
      }
    }

    alert("이미 있는 닉네임입니다.");
    return;
  }

  const handleKeyDown = (event) => {
    if (event.key === "Enter") {
      handleLogin();
    }
  };

  return (
    <div className="Main">
      <div className="main-space">
        <img src="/public_assets/crazyarcade_logo.png" alt="logo" />
      </div>
      <div className="login-frame">
        <div className="login-inner">
          <div className="login-row">
            <div className="login-label">아이디</div>
            <input type="text" ref={inputIDRef} className="login-input" />
          </div>

          <div className="login-row">
            <div className="login-label">비밀번호</div>
            <input type="password" ref={inputPWRef} className="login-input" onKeyDown={handleKeyDown} />
          </div>

          <div className="button-row">
            <button className="sub-btn" onClick={() => setNewID(true)}>NEW ID</button>
            <button className="login-btn" onClick={handleLogin}>LOGIN</button>
          </div>
        </div>
      </div>
      {
        newID &&
        <Window title={"회원가입"} onClose={() => { setNewID(false); isNewIDOkayRef.current = false; }}>
          <div className="form-box">
            <div className="form-inner">
              <div className="form-row">
                <div className="label-box">게임아이디</div>
                <input ref={inputNewIDRef} className="input-box" />
                <Button width={100} height={40} textSize="16px" onClick={handleCheckID}>아이디확인</Button>
              </div>

              <div className="form-row">
                <div className="label-box">비밀번호</div>
                <input type="password" ref={inputNewPWRef} className="input-box" />
              </div>

              <div className="form-row">
                <div className="label-box">비밀번호확인</div>
                <input type="password" ref={inputNewPWRepeatRef} className="input-box" />
              </div>

              <div className="form-row">
                <div className="label-box">닉네임</div>
                <input ref={inputNewNicknameRef} className="input-box" />
              </div>
            </div>

            <div className="form-buttons">
              <Button width={100} height={40} textSize="24px" color="#1f8ae0" onClick={handleCreateID}>확인</Button>
            </div>
          </div>
        </Window>
      }
      <div
        className={`overlay ${isLoggingIn ? "show" : ""}`}
        role="status"
        aria-hidden={!isLoggingIn}
        aria-live="polite"
      >
        <div className="spinner" aria-hidden="true" />
        <div className="text">로그인중...</div>
      </div>
    </div>
  );
};

export default Main;