import { createFileRoute, Link } from "@tanstack/react-router";
import SiteFrame from "@/components/SiteFrame";
import "@/styles/vicehub-growth.css";

export const Route = createFileRoute("/referral-terms")({
  head: () => ({ meta: [{ title: "Referral Programme Terms — VICEHUB" }, { name: "robots", content: "index,follow" }] }),
  component: ReferralTermsPage,
});

function ReferralTermsPage() {
  return <SiteFrame eyebrow="VICEHUB / REFERRAL PROGRAMME">
    <article className="vh-referral-terms">
      <span className="fh-section-kicker">CREATOR REWARDS · VERSION 3.1 · 1 DECEMBER 2026</span>
      <h1>Referral Programme Terms</h1>
      <section><h2>Programme operator and contracting party</h2><p>DROPEAT LTD, a private limited company registered in England and Wales (company number 17557731), registered office: 71–75 Shelton Street, Covent Garden, London, WC2H 9JQ, United Kingdom. Contact: contact@dropeat.co.uk. References to VICEHUB in these terms mean DROPEAT LTD as programme operator.</p><p><a href="mailto:contact@dropeat.co.uk">contact@dropeat.co.uk</a> · <Link to="/legal-notice">Legal notice</Link></p></section>
      <p className="vh-terms-lead">Share VICEHUB with a new creator. They receive a first-invoice discount; you earn a cash commission on eligible paid subscription invoices for up to twelve months.</p>
      <h2>1. The reward</h2>
      <ul>
        <li>The referred person receives 20% off the first paid monthly membership invoice.</li>
        <li>The referrer earns 25% / 8% for Starter, 30% / 10% for Creator Pro and 35% / 12% for Elite: the first percentage applies to the first eligible paid invoice, the second to eligible renewal invoices from month 2 through month 12. The basis is money actually paid after discounts and excluding tax.</li>
        <li>The maximum period is 12 months from the first successful paid invoice and no more than 12 eligible payments. Cancellation stops future commissions; resubscription does not restart the period. Both parties receive a one-time monthly download bonus of 10 / 30 / 60 clips depending on the initial Starter / Creator Pro / Elite subscription. Bonuses expire at the end of that calendar month; free accounts can use bonuses on the discovery selection. An eligible link is stored on the device for up to 60 days.</li>
      </ul>
      <h2>2. Validation and cash payouts</h2>
      <ul>
        <li>Commissions remain pending for 30 days after payment confirmation. During this period VICEHUB may review the transaction for refunds, disputes, reversals or suspected abuse.</li>
        <li>After validation, the commission becomes available for a cash payout in the same currency, subject to the £25 (or equivalent supported currency) minimum payout threshold, successful Stripe Connect onboarding, verification and administrative approval.</li>
        <li>Available commissions remain in the affiliate balance until a payout is requested. A submitted request reserves the selected available balance while VICEHUB reviews it.</li>
        <li>Commissions are cash remuneration for eligible referrals, not promotional account credits. Payouts are sent by Stripe Connect to the affiliate's connected account. Stripe may apply verification, processing, currency and payout timing requirements. VICEHUB does not collect or store bank account credentials.</li>
      </ul>
      <h2>3. Eligibility and prohibited activity</h2>
      <ul>
        <li>The referred customer must be a genuinely new VICEHUB subscriber and must use a valid referral link before checkout.</li>
        <li>Self-referrals, duplicate accounts, false identities, automated sign-ups, spam, misleading claims, cookie stuffing and paid search bidding on VICEHUB brand terms are prohibited.</li>
        <li>Referrers must clearly disclose that they may receive a cash commission when sharing their referral link. Do not imply that earnings are guaranteed.</li>
      </ul>
      <h2>4. Refunds, disputes and abuse</h2>
      <p>The commission is conditional on the referred payment remaining valid. VICEHUB may withhold, cancel, reverse or recover pending or available commissions where a payment is refunded, reversed, disputed or associated with suspected abuse. If a commission has already been paid, VICEHUB may offset the amount against future commissions or pursue recovery where legally permitted. Accounts involved in abuse may be suspended from the programme.</p>
      <h2>5. No earnings guarantee</h2>
      <p>There is no guaranteed income. Results depend on genuine referrals who independently choose to purchase a membership. The programme is one-level only; no commission is paid on referrals made by your referrals.</p>
      <h2>6. Changes and contact</h2>
      <p>VICEHUB may amend or suspend the programme where reasonably necessary, including to prevent abuse or comply with law. The terms in force at the time of the qualifying referral apply, subject to applicable consumer law.</p>
      <p className="vh-terms-note">This programme pays cash referral commissions. It does not create an employment, worker, agency or partnership relationship and does not guarantee income. Affiliates must provide accurate information to Stripe, complete identity and payout verification, and remain responsible for tax declarations and any registration or reporting obligations applicable to them. Payout availability, bank settlement times and fees may depend on Stripe, the receiving country and the financial institution. The minimum payout is £25 / €25 / $25 in the corresponding currency. These terms apply subject to mandatory consumer, tax and other applicable laws.</p>
      <Link to="/dashboard" className="fh-btn solid big">Back to creator dashboard</Link>
    </article>
  </SiteFrame>;
}
