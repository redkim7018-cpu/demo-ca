import { useEffect, useState } from "react";
import axios from "axios";
import "./NeedleQuest.css";

const BASE_URL = process.env.REACT_APP_BASE_URL;

const apiUrl = `http://${BASE_URL}`;
const wsUrl = `ws://${BASE_URL}`;

export default function NeedleQuest({ username }) {
  const [used, setUsed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [rewarded, setRewarded] = useState(false);
  const [exp, setExp] = useState(0);

  useEffect(() => {

    async function fetchInfo() {
      // ID 가져오기
      const resId = await axios.get(`/db/players?nickname=${username}`);
      const playerId = resId.data.id;

      axios
        .get(`${apiUrl}/db/players/${playerId}/matches`)
        .then((res) => {
          const matches = res.data?.matches ?? [];
          const anyUsed = matches.some((m) => m.is_needle_used === true);
          setUsed(anyUsed);
        })
        .catch((err) => {
          console.error("데이터 요청 실패:", err);
          setUsed(false);
        })
        .finally(() => setLoading(false));
    }
    fetchInfo();
  }, [username]);

  const handleRewardClick = () => {
    if (used && !rewarded) {
      const rewardExp = 100;
      setExp(rewardExp);
      setRewarded(true);
      alert(`🎉 경험치 ${rewardExp} XP를 획득했습니다!`);
    }
  };

  return (
    <div
      className="needle-quest"
    >
      <div className="quest-overlay">
        <h3>📌 퀘스트: 바늘 사용하기</h3>
        <p>🔍 조건: 바늘 아이템을 한 번이라도 사용하세요!</p>
        {loading ? (
          <p>⏳ 로딩 중…</p>
        ) : (
          <>
            <p>
              🧪 사용 여부:{" "}
              <span className={used ? "true" : "false"}>
                {used ? "✅ 1/1" : "❌ 0/1"}
              </span>
            </p>
            <p>
              🎯 퀘스트 완료:{" "}
              <span className={used ? "completed" : "incomplete"}>
                {used ? "✅ 완료됨" : "❌ 미완료"}
              </span>
            </p>
            <button
              className="reward-button"
              onClick={handleRewardClick}
              disabled={!used || rewarded}
            >
              {rewarded ? "🎁 보상 수령 완료" : "🎁 보상 받기"}
            </button>

            {rewarded && (
              <p className="exp-gain">✨ 획득한 경험치: +{exp} XP</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
