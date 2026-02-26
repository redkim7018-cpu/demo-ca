import "./Button.css"
import { useState } from "react";

/**
 * 버튼 컴포넌트입니다.  
 * color: 버튼 배경색. 반드시 16진수 색상코드로 입력해주세요. 기본값: #ff8c19  
 * textColor: 버튼 글자색. 기본값: white  
 * textSize: 글자 크기. 문자열로 주세요. (예: "15px") 기본값: 버튼 크기에 맞춤
 * children: 버튼 안에 들어갈 내용  
 * onClick: 버튼 클릭 시 실행될 함수  
 * disabled: 버튼 비활성화 여부. 기본값: false  
 * className: 추가로 적용할 CSS 클래스명  
 * name: 버튼 name 속성  
 * width: 버튼 너비(px). 문자열  
 * height: 버튼 높이(px). 문자열
 */
export default function Button({
  color = "#ff8c19",
  textColor = "white",
  textSize = "",
  children,
  onClick = () => {},
  disabled = false,
  className = "",
  name = "",
  width,
  height,
}) {

  const [isPressed, setIsPressed] = useState(false);

  // 색상 진하게 하는 함수
  function darkenColor(hex, amount) {
    let col = hex.replace("#", "");
    if (col.length === 3) col = col.split("").map((c) => c + c).join("");
    const num = parseInt(col, 16);
    let r = (num >> 16) - amount;
    let g = ((num >> 8) & 0x00ff) - amount;
    let b = (num & 0x0000ff) - amount;
    r = Math.max(0, r);
    g = Math.max(0, g);
    b = Math.max(0, b);
    return `rgb(${r},${g},${b})`;
  }

  const darkenedColor = darkenColor(color, 40);
  const disabledColor = '#868e96'


  const style = {
    background:
      disabled
      ? `linear-gradient(180deg, ${darkenColor(disabledColor, 40)} 0%, ${disabledColor} 10%, ${darkenColor(disabledColor, 40)} 90%)` :
      isPressed
      ? `linear-gradient(180deg, ${darkenedColor} 0%, ${color} 10%, ${darkenedColor} 90%)`
      : `linear-gradient(180deg, ${color} 0%, ${darkenedColor} 10%, ${color} 90%)`,
    border: `2px solid ${disabled ? "gray" : darkenedColor}`,
    fontSize: textSize === "" ? `${Math.min(width, height) / 3}px` : textSize,
    width: width + "px" || "auto",
    height: height + "px" || "auto",
  };

  return (
    <button
      onMouseDown={() => setIsPressed(true)}
      onMouseUp={() => setIsPressed(false)}
      onMouseLeave={() => setIsPressed(false)}
      onClick={(e) => onClick(e)}
      style={style}
      className={`Button ${className}`}
      name={name}
      disabled={disabled}
    >
      <span style={{ color: isPressed || disabled ? "gray" : textColor }} className="text">
        {children}
      </span>
    </button>
  );
}
