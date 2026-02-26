import "./PlayerCard.css";

const PlayerCard = ({ image, nickname, nicknameColor = "#0a64b5", state, stateColor }) => {
  return (
    <div className="PlayerCard">
      {/* 이미지를 .top 래퍼 안에 두고, img에 .avatar 클래스 지정 */}
      <div className="top">
        <img src={image} alt={nickname} className="avatar" />
      </div>

      <div className="nickname" style={{color: nicknameColor}}>{nickname}</div>
      <div className="state" style={{color: stateColor}}>{state}</div> 
    </div>
  );
};

export default PlayerCard;