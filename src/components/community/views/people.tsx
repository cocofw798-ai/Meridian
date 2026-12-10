import { PersonTile } from "@/components/community/parts";
import { Icon } from "@/components/icons";
import { EmptyState } from "@/components/ui/empty-state";
import type { PersonCard } from "@/modules/community/queries";

export function PeopleView({ userId, people, q, openToWork }: { userId: string; people: PersonCard[]; q: string; openToWork: boolean }) {
  return (
    <>
      <header className="animate-enter">
        <h1 className="text-[34px] leading-[1.04] sm:text-5xl">Find people.</h1>
        <p className="mt-2 max-w-xl text-[15px] text-ink-soft">
          Search by name, trade, town, school or company. Try &ldquo;plumber&rdquo;, &ldquo;Lisbon&rdquo; or &ldquo;MIT&rdquo;.
        </p>
      </header>

      <form role="search" className="mt-6 flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 basis-64">
          <Icon name="search" className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            maxLength={60}
            placeholder="Search people"
            aria-label="Search people"
            className="block min-h-12 w-full rounded-xl border border-line bg-surface pr-3 pl-11 text-base text-ink shadow-soft-sm placeholder:text-ink-faint focus:border-brand-500 focus:shadow-[0_0_0_4px_rgb(16_185_129/0.15)] focus:outline-none sm:text-sm"
          />
        </div>
        <label className="inline-flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 text-sm font-medium shadow-soft-sm">
          <input type="checkbox" name="open" value="1" defaultChecked={openToWork} className="h-4 w-4 accent-brand-600" />
          Open to work
        </label>
        <button type="submit" className="inline-flex min-h-12 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-ink shadow-soft-sm hover:bg-primary-hover">
          Search
        </button>
      </form>

      {people.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-ink/20">
          <EmptyState
            icon="customers"
            title={q || openToWork ? "No one matches that yet." : "No one here yet."}
            description={q || openToWork ? "Try a shorter word, or a town or trade instead." : "Make your profile and you'll be the first."}
          />
        </div>
      ) : (
        <>
          <p className="mt-6 text-sm text-ink-soft">
            {people.length === 1 ? "1 person" : `${people.length} people`}
            {q ? ` matching “${q}”` : ""}
          </p>
          <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {people.map((person) => (
              <li key={person.user_id}>
                <PersonTile person={person} me={userId} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

