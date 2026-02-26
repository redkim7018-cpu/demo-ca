import './SaveTheChildren.css';
import { useState, useEffect } from 'react';
import Save_friend from "../images/Save_friend.png"
import axios from 'axios';

// 구출 횟수을 체크하는 컴포넌트
// playerId로 해당 플레이어의 매치 데이터를 조회
// 구출 횟수가 3회 이상인 매치를 찾아냄
// 3회 이상이 5번 충족되면 퀘스트 완료로 표시

function SaveTheChildren({ username }) {
    const [Match, setMatch] = useState({ matches: [] });

    useEffect(() => {
        async function fetchInfo() {

            // ID 가져오기
            const resId = await axios.get(`/db/players?nickname=${username}`);
            const playerId = resId.data.id;

            const url = `/db/players/${playerId}/matches`;
            axios.get(url).then(res => { setMatch(res.data); console.log(res.data) });
        }
        fetchInfo();
    }, [username]);

    const Count_Rescue = () => {
        const matchesArray = Match?.matches || [];
        let count = 0;
        for (let match of matchesArray) {
            if (match.saved_count >= 3) {
                count += 1;
                if (count >= 5) {
                    return true;
                }
            }
        }
        return `${count} / 5`;
    }
    const questResult = Count_Rescue();
    const isCompleted = questResult === true;

    return (
        <div className='Covered_All'>
            <img src={Save_friend} alt="게임 이미지" className="Game_Img" />
            <div className='Covered_Text'>
                <div className='Notice'>한 게임당 아군 3회 구출 5회</div>
                <div className='Result'>{isCompleted ? '✅ 퀘스트 완료!' : `${questResult}`}</div>
            </div>
        </div>
    )
}

export default SaveTheChildren;