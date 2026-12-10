/**
 * The investing partner shown on the Markets page: a licensed broker's
 * affiliate (referral) link. Meridian earns a fee from the broker when
 * someone opens an account through it; Meridian never handles anyone's
 * money and gives no advice.
 *
 * To switch it on, fill in the broker's name and the personal affiliate link
 * from its partner program. Brokers that offer CFDs must show their own risk
 * warning: paste it word for word into riskWarning. With no link set the
 * card stays hidden.
 */
export const BROKER: { name: string; url: string; riskWarning: string } = {
  name: "",
  url: "",
  riskWarning: "",
};

export function brokerLink(): { name: string; url: string; riskWarning: string } | null {
  const name = BROKER.name.trim();
  const url = BROKER.url.trim();
  if (!name || !/^https:\/\/[^\s]+$/.test(url)) return null;
  return { name, url, riskWarning: BROKER.riskWarning.trim() };
}
