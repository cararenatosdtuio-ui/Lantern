# LANTERN 결제 정책 — 계좌이체 전용

LANTERN의 현재 결제 설계는 **대한민국 원화(KRW) 계좌이체만 허용**합니다.

- 카드, 휴대폰 결제, Google Play 결제, Apple 인앱 결제, 전자지갑은 활성화하지 않습니다.
- 결제 주문은 생성 직후 `pending` 상태입니다.
- 운영자가 실제 은행 입금 내역과 주문 금액을 대조한 뒤 관리자 API로 확인해야 `paid`가 됩니다.
- 앱은 입금 확인 전 상품·유료 권한을 지급하면 안 됩니다.
- 계좌번호는 저장소에 넣지 않고 배포 환경변수로만 설정합니다.

## 필요한 환경변수

`TRANSFER_BANK_NAME`, `TRANSFER_ACCOUNT_NUMBER`, `TRANSFER_ACCOUNT_HOLDER`, `PAYMENT_ADMIN_SECRET`.

## 확인 API

`POST /api/v1/payments/orders` (로그인 필요), `GET /api/v1/payments/orders` (로그인 필요), `POST /api/v1/admin/payments/:id/confirm` (관리자 비밀 헤더 필요).

관리자 확인 API는 현재 운영자 수동 대조용 기본 기능입니다. 실제 자동 입금 대사, 세금계산·영수증, 환불·분쟁 처리, 미성년자 보호 및 전자상거래 관련 고지는 출시 전 별도 검토가 필요합니다. 은행 계좌 소유자의 승인과 적법한 사업자 결제 운영이 확인되기 전에는 실제 결제를 받지 마세요.


## LANTERN COIN (LC)
- LC is a closed-loop platform credit used only for eligible LANTERN digital goods and creator support.
- LC cannot be withdrawn, redeemed for cash, transferred to another user, or exchanged for another currency.
- Current packages: 100 LC / 1,000 KRW, 500 LC / 5,000 KRW, 1,000 LC / 10,000 KRW. These are configurable product defaults and must be reviewed before commercial launch.
- Top-up orders begin as pending. An operator must verify the actual bank deposit; the confirmation endpoint then credits the user's LC balance and writes an immutable ledger entry in one database transaction.
- Purchases debit LC on the server with row locking and an idempotency key. Client-side balance changes are never trusted.
- This is not automatic bank-payment detection or recurring automatic billing. Those require a contracted payment/banking provider, verified webhook signature handling, reconciliation, refunds and dispute workflows.
- Developer proceeds, if later enabled, remain platform-only LC balances; no cash-out route is provided.
- Apply `apps/api/migrations/002_lantern_coin.sql` to existing databases. New local databases created from scratch run the migration scripts in order.
- Do not enable real-money sales until business/guardian authorization where applicable, payment-provider approval, consumer disclosures, tax/refund handling, and legal review are complete.
