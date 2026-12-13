type Block = { title: string; items: string[] }

/** Numbered sections of short bullet points: the shape of every rules-and-policy page. */
export function InfoBlocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => (
        <section key={b.title} className="space-y-2 break-inside-avoid">
          <h2 className="text-xl font-bold">
            {i + 1}. {b.title}
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            {b.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
