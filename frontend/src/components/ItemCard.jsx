import "./ItemCard.css"
import Button from "./Button";

const ItemCard = ({ itemId, name, imgURL, price, onClick = () => {}, width = "", height = ""}) => {
    return(
        <div className="ItemCard" style={{ width: width === "" ? "100%" : width, height: height === "" ? "100%" : height }}>
            <img
                src={imgURL}
            />
            <div className="item-info">
                <h1 className="item-name">{name}</h1>
                <div className="price-and-button-container">
                    <h1 className="item-price">{price}원</h1>
                    <Button color="#3FA9F5" className="buy-button" onClick={() => onClick(itemId, price)} width={50} height={30} textSize="16px">구매</Button>
                </div>
            </div>
        </div>
    )
};

export default ItemCard;