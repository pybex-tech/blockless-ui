import { Button } from "./ui/button";

/** Loads the next page of a list, if there is one. */
export function More({ list }: { list: { hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown } }) {
  if (!list.hasNextPage) return null;
  return <div className="mt-4 flex justify-center"><Button look="secondary" busy={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>Show more</Button></div>;
}
