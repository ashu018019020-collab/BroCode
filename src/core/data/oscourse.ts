/**
 * Data access for Operating Systems.
 *
 * Loader only: `public/generated/os-course/index.json` is produced by `scripts/os-course.cjs`
 * from `content/os-mastery/`. All progress rules live in `core/learning/oscourse.ts`.
 */
import { useEffect, useState } from 'react';
import type { OsCourseFile } from '../learning/oscourse';

let cached: Promise<OsCourseFile> | null = null;

function load(): Promise<OsCourseFile> {
  if (!cached) {
    cached = fetch('generated/os-course/index.json')
      .then((response) => {
        if (!response.ok) throw new Error(`os-course/index.json: ${response.status}`);
        return response.json() as Promise<OsCourseFile>;
      })
      .catch((error) => { cached = null; throw error; });
  }
  return cached;
}

export function useOsCourse(): OsCourseFile | null {
  const [data, setData] = useState<OsCourseFile | null>(null);
  useEffect(() => {
    let live = true;
    load().then((course) => { if (live) setData(course); }).catch(() => { /* the page shows its loading state */ });
    return () => { live = false; };
  }, []);
  return data;
}
