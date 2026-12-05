/**
 * Data access for Data Structures & Algorithms.
 *
 * Loader only: `public/generated/dsa-course/index.json` is produced by `scripts/dsa-course.cjs`
 * from `content/dsa-mastery/`, and every progress rule lives in `core/learning/dsacourse.ts`.
 */
import { useEffect, useState } from 'react';
import type { NCourseFile } from '../learning/ncourse';

let cached: Promise<NCourseFile> | null = null;

function load(): Promise<NCourseFile> {
  if (!cached) {
    cached = fetch('generated/dsa-course/index.json')
      .then((response) => {
        if (!response.ok) throw new Error(`dsa-course/index.json: ${response.status}`);
        return response.json() as Promise<NCourseFile>;
      })
      .catch((error) => { cached = null; throw error; });
  }
  return cached;
}

export function useDsaCourse(): NCourseFile | null {
  const [data, setData] = useState<NCourseFile | null>(null);
  useEffect(() => {
    let live = true;
    load().then((course) => { if (live) setData(course); }).catch(() => { /* the page shows its loading state */ });
    return () => { live = false; };
  }, []);
  return data;
}
