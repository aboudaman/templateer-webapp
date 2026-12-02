import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import "./back-link.css";

/**
 * "All templates" link, pinned in the page margin under the site header so it
 * is always reachable while scrolling without covering any page content.
 */
export default function BackLink() {
    return (
        <Link href="/" className="back-pin" aria-label="All templates" title="All templates">
            <ArrowLeft size={16} />
            <span>All templates</span>
        </Link>
    );
}