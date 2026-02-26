import { useState } from "react";
import './Tablist.css'; // Don't forget this import

export default function TabList({ width = "", height = "", align = "left", tabSize = "", children }) {

  const tabs = [...children].map((child) => child.props.className);
  const [activeIndex, setActiveIndex] = useState(0);

  return (
    <div className="TabList">

      <div className="tab-buttons-wrapper" style={{ display: "flex", justifyContent: align }}>
        {tabs.map((tab, i) => (
          <button
            key={i}
            onClick={() => setActiveIndex(i)}
            className={i === activeIndex ? 'active' : ''}
            style={{
              fontSize: tabSize == "" ? "36px" : tabSize
            }}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* 탭 내용 영역 */}
      <div className="tab-content" style={{
        padding: "16px",
        width: width === "" ? "auto" : width,
        height: height === "" ? "auto" : height,
        boxSizing: "border-box"
      }}>
        {children[activeIndex]}
      </div>
    </div>
  );
}