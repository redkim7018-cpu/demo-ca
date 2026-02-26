import React, { useState, useRef, useEffect } from "react";
import "./Window.css";

export default function Window({ title, width = "", height = "", onClose = () => {}, children }) {
    const windowRef = useRef(null);
    const [position, setPosition] = useState({ x: 0, y: 0 });
    const [dragging, setDragging] = useState(false);
    const [offset, setOffset] = useState({ x: 0, y: 0 });

    // 헤더 누르면 드래그할 수 있도록 설정
    const handleMouseDownOnHeader = (e) => {
        setDragging(true);
        const rect = windowRef.current.getBoundingClientRect();
        setOffset({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
        });
    };

    // 마운트 시...
    useEffect(() => {

        // 창을 화면 중앙에 배치
        if (!windowRef.current) return;
        const rect = windowRef.current.getBoundingClientRect();
        const centerX = window.innerWidth / 2 - rect.width / 2;
        const centerY = window.innerHeight / 2 - rect.height / 2;
        setPosition({ x: centerX, y: centerY });

        // Esc키 입력 시 창 끄는 함수 호출
        const handleKeyDown = (e) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [])

    // 드래그 상태가 업데이트되면...
    useEffect(() => {

        // 마우스 움직일 때 위치 업데이트하는 함수
        const handleMouseMove = (e) => {
            if (!dragging) return;
            setPosition({
                x: e.clientX - offset.x,
                y: e.clientY - offset.y,
            });
        };

        // 마우스 뗐을 때 드래그 중지하는 함수
        const handleMouseUp = () => {
            setDragging(false);
        };

        // 위 함수들을 이벤트 리스너에 할당한다.
        if (dragging) {
            window.addEventListener("mousemove", handleMouseMove);
            window.addEventListener("mouseup", handleMouseUp);
        }

        return () => {
            window.removeEventListener("mousemove", handleMouseMove);
            window.removeEventListener("mouseup", handleMouseUp);
        };
    }, [dragging, offset]);

    return (
        <div
            ref={windowRef}
            className="Window"
            style={{
                left: `${position.x}px`,
                top: `${position.y}px`,
                width: width === "" ? "auto" : width,
                height: height === "" ? "auto" : height
            }}
        >
            <div className="Window-header" onMouseDown={handleMouseDownOnHeader}>
                <span className="Window-title">{title}</span>
                <button className="Window-close" onClick={onClose}>
                    ✕
                </button>
            </div>
            <div className="Window-content">{children}</div>
        </div>
    );
}
