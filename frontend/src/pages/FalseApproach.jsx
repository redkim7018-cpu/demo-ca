import { useNavigate } from "react-router-dom";
import { useEffect } from "react";

export default function FalseApproach() {

    const navigate = useNavigate();

    useEffect(() => {
        alert("로그인 페이지로 이동합니다.");
        navigate("/login", { replace: true });  // 이 함수는 이펙트나 이벤트 핸들러 안에서 호출되어야 합니다.
    }, [navigate]);

    return (
        <div>
            
        </div>
    )
}