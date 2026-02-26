import Button from "./Button";
import "./RoomCard.css"

const RoomCard = ({ roomTitle, roomID = 0, currentPeople, onClickJoin }) => {

    return (
        <div className="RoomCard">
            <div className="imgcover">
                <img src={'/public_assets/bomb' + (roomID % 10) + '.png'} alt="room image" />
            </div>
            <div className="info-section">
                <div className="room-title">
                    <div className="room-number">{String(roomID).padStart(3, '0')}</div>
                    {roomTitle}
                </div>
                <div className="room-info">
                    <p className="currentPeople">{currentPeople}/8</p>
                    <Button onClick={onClickJoin} width={60} height={30} textSize="20px" disabled={currentPeople >= 8}>
                        {currentPeople >= 8 ? "FULL" : "입장"}
                    </Button>
                </div>
            </div>
        </div>
    )
}

export default RoomCard;