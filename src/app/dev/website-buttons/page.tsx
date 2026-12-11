import { WebsiteButtons } from "@/components/business-page/website-buttons";

/** Preview of the website buttons card with made-up links (local development only). */
export default function WebsiteButtonsPreview() {
  return (
    <main data-app className="mx-auto max-w-lg p-4">
      <WebsiteButtons
        siteUrl="https://meridian.example"
        pageUrl="https://meridian.example/b/bakker-installatie"
        bookingOn
        formUrl="https://meridian.example/f/0123456789abcdef0123456789abcdef"
        inviteUrl="https://meridian.example/r/abcd2345"
      />
    </main>
  );
}
