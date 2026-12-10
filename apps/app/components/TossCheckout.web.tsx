import React, { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    TossPayments?: (clientKey: string) => {
      widgets: (args: { customerKey: string }) => {
        setAmount: (amount: { currency: "KRW"; value: number }) => Promise<void>;
        renderPaymentMethods: (args: { selector: string }) => Promise<void>;
        renderAgreement: (args: { selector: string }) => Promise<void>;
        requestPayment: (args: { orderId: string; orderName: string; successUrl: string; failUrl: string }) => Promise<void>;
      };
    };
  }
}

type TossWidgets = {
  setAmount: (amount: { currency: "KRW"; value: number }) => Promise<void>;
  renderPaymentMethods: (args: { selector: string }) => Promise<void>;
  renderAgreement: (args: { selector: string }) => Promise<void>;
  requestPayment: (args: { orderId: string; orderName: string; successUrl: string; failUrl: string }) => Promise<void>;
};

type Props = {
  clientKey: string;
  customerKey: string;
  orderId: string;
  orderName: string;
  amount: number;
  onError?: (message: string) => void;
};

function loadTossSdk(): Promise<void> {
  if (window.TossPayments) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[src="https://js.tosspayments.com/v2/standard"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("토스 결제 SDK를 불러오지 못했어요.")), { once: true });
      if (window.TossPayments) resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://js.tosspayments.com/v2/standard";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("토스 결제 SDK를 불러오지 못했어요."));
    document.head.appendChild(script);
  });
}

export default function TossCheckout({ clientKey, customerKey, orderId, orderName, amount, onError }: Props) {
  const widgetsRef = useRef<TossWidgets | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    loadTossSdk().then(async () => {
      if (!window.TossPayments) throw new Error("토스 결제 SDK를 초기화할 수 없어요.");
      const toss = window.TossPayments(clientKey);
      const widgets = toss.widgets({ customerKey });
      await widgets.setAmount({ currency: "KRW", value: amount });
      await widgets.renderPaymentMethods({ selector: "#lantern-toss-payment-methods" });
      await widgets.renderAgreement({ selector: "#lantern-toss-agreement" });
      widgetsRef.current = widgets;
      if (active) setReady(true);
    }).catch((e: any) => {
      if (!active) return;
      const message = e.message || "결제 화면을 준비하지 못했어요.";
      setError(message);
      onError?.(message);
    });
    return () => { active = false; widgetsRef.current = null; setReady(false); };
  }, [clientKey, customerKey, amount, onError]);

  async function pay() {
    if (busy || !ready || !window.TossPayments) return;
    setBusy(true); setError("");
    try {
      const widgets = widgetsRef.current;
      if (!widgets) throw new Error("결제 화면이 초기화되지 않았어요. 새로고침 후 다시 시도해 주세요.");
      await widgets.requestPayment({
        orderId,
        orderName,
        successUrl: window.location.origin + "/payment-result",
        failUrl: window.location.origin + "/payment-result"
      });
    } catch (e: any) {
      const message = e.message || "결제가 취소되었거나 실패했어요.";
      setError(message);
      onError?.(message);
    } finally {
      setBusy(false);
    }
  }

  return <div style={{ width: "100%", background: "#15111f", border: "1px solid #49365e", borderRadius: 14, padding: 16, color: "#f5efff", boxSizing: "border-box" }}>
    <div style={{ color: "#d5baff", fontWeight: 900, fontSize: 14, marginBottom: 4 }}>안전한 토스페이먼츠 결제</div>
    <div style={{ color: "#a99db9", fontSize: 11, marginBottom: 12 }}>{amount.toLocaleString("ko-KR")}원 · 주문번호 {orderId.slice(0, 8)}</div>
    <div id="lantern-toss-payment-methods" style={{ width: "100%", minHeight: 110 }} />
    <div id="lantern-toss-agreement" style={{ width: "100%", marginTop: 8 }} />
    {error ? <div style={{ color: "#ff9da8", fontSize: 12, marginTop: 10 }}>{error}</div> : null}
    <button type="button" onClick={pay} disabled={!ready || busy} style={{ width: "100%", border: 0, borderRadius: 10, padding: 14, marginTop: 14, background: ready && !busy ? "#b98aff" : "#62536f", color: "#170f23", fontWeight: 900, cursor: ready && !busy ? "pointer" : "wait" }}>
      {busy ? "결제창 여는 중..." : ready ? "결제하고 LC 충전" : "결제 화면 준비 중..."}
    </button>
    <div style={{ color: "#84798f", fontSize: 10, lineHeight: 1.5, marginTop: 10 }}>결제 인증이 끝나도 서버에서 결제 금액과 승인 결과를 확인한 뒤에만 LC가 적립됩니다.</div>
  </div>;
}
