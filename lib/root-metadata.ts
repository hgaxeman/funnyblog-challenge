import type { Metadata } from "next";
import { SITE_DESCRIPTION, SITE_NAME } from "./site";

/** Shared by every root layout in `app/`. */
export const rootMetadata: Metadata = {
  title: {
    default: SITE_NAME,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
};
