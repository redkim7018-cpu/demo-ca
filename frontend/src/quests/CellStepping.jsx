import './CellStepping.css';
import { useState, useEffect } from 'react';
import axios from 'axios';
import game_Img from "../images/game_Img.png"

function CellStepping({ username }) {

  const [Match, setMatch] = useState({ matches: [] });

  useEffect(() => {
    async function fetchInfo() {

      // ID 가져오기
      const resId = await axios.get(`/db/players?nickname=${username}`);
      const playerId = resId.data.id;

      // 경기 가져오기
      await axios.get(`/db/players/${playerId}/matches`).then(res => { setMatch(res.data); console.log(res.data) });
    }
    fetchInfo();
  }, [username]);


  const Count_Rank_One = () => {
    const matchesArray = Match?.matches || [];
    let count = 0;
    for (let match of matchesArray) {
      if (match.cell_stepping_rank === 1) {
        count += 1;
        if (count >= 5) {
          return true;
        }
      }
    }
    return `${count} / 5`;
  }

  const questResult = Count_Rank_One();
  const isCompleted = questResult === true;

  return (
    <div className='Covered_All' style={{ padding: 20 }}>
      <img src={game_Img} alt="게임 이미지" className="Game_Img" />
      <div className='Covered_Text'>
        <div className='Notice'>땅따먹기 5회 승리</div>
        <div className='Result'>{isCompleted ? '✅ 퀘스트 완료!' : `${questResult}`}</div>
      </div>
    </div>
  );
}

export default CellStepping;
