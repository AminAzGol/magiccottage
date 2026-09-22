"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ARTICLE_MEDIA_SHARES,
  ARTICLE_MEDIA_SIDE_LABELS,
  ARTICLE_SECTION_LAYOUT_LABELS,
  normalizeSlug,
  type ArticleMediaShare,
  type ArticleMediaSide,
  type ArticleSectionLayout,
} from "@magic-cottage/shared";
import { api, ApiError } from "../../lib/api";
import { AdminMarkdownField } from "../../components/admin/AdminMarkdownField";
import { AdminSearchPick } from "../../components/admin/AdminSearchPick";
import { ListingMediaField } from "../../components/admin/ListingMediaField";
import type { MediaItem } from "../../lib/media";

type DraftSection = {
  key: string;
  layout: ArticleSectionLayout;
  markdown: string;
  media: MediaItem | null;
  mediaSide: ArticleMediaSide;
  mediaShare: ArticleMediaShare;
};

type AdminArticle = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  isPublished: boolean;
  isAbout: boolean;
  sortOrder: number;
  cover?: MediaItem | null;
  media?: MediaItem[];
  sections: {
    id: string;
    layout: ArticleSectionLayout;
    markdown: string;
    media: MediaItem | null;
    mediaSide: ArticleMediaSide;
    mediaShare: number;
  }[];
  relatedProducts: { id: string; name: string; slug: string }[];
};

type ProductPick = { id: string; name: string; slug: string };

function newSection(layout: ArticleSectionLayout = "SINGLE"): DraftSection {
  return {
    key: crypto.randomUUID(),
    layout,
    markdown: "",
    media: null,
    mediaSide: "START",
    mediaShare: layout === "SPLIT" ? 30 : 50,
  };
}

const empty = {
  slug: "",
  title: "",
  excerpt: "",
  cover: [] as MediaItem[],
  isPublished: false,
  isAbout: false,
  sortOrder: 0,
  sections: [newSection()],
  productIds: [] as string[],
};

function shareValue(value: number): ArticleMediaShare {
  return (ARTICLE_MEDIA_SHARES as readonly number[]).includes(value) ? (value as ArticleMediaShare) : 50;
}

export function AdminArticleEditorPage({ articleId }: { articleId: string | null }) {
  const client = useQueryClient();
  const router = useRouter();
  const [form, setForm] = useState(empty);
  const article = useQuery({
    queryKey: ["admin", "articles", articleId],
    queryFn: () => api<AdminArticle>(`/admin/articles/${articleId}`),
    enabled: Boolean(articleId),
  });
  const products = useQuery({
    queryKey: ["admin", "products"],
    queryFn: () => api<ProductPick[]>("/admin/products"),
  });

  useEffect(() => {
    if (!article.data) return;
    setForm({
      slug: article.data.slug,
      title: article.data.title,
      excerpt: article.data.excerpt,
      cover: article.data.cover ? [article.data.cover] : (article.data.media ?? []),
      isPublished: article.data.isPublished,
      isAbout: article.data.isAbout,
      sortOrder: article.data.sortOrder,
      sections: article.data.sections.map((section) => ({
        key: section.id,
        layout: section.layout,
        markdown: section.markdown,
        media: section.media,
        mediaSide: section.mediaSide,
        mediaShare: shareValue(section.mediaShare),
      })),
      productIds: article.data.relatedProducts.map((product) => product.id),
    });
  }, [article.data]);

  function patchSection(key: string, next: Partial<DraftSection>) {
    setForm((current) => ({
      ...current,
      sections: current.sections.map((section) => (section.key === key ? { ...section, ...next } : section)),
    }));
  }

  function moveSection(index: number, delta: number) {
    const next = index + delta;
    if (next < 0 || next >= form.sections.length) return;
    const copy = [...form.sections];
    const [item] = copy.splice(index, 1);
    copy.splice(next, 0, item);
    setForm({ ...form, sections: copy });
  }

  const save = useMutation({
    mutationFn: () =>
      api<AdminArticle>(articleId ? `/admin/articles/${articleId}` : "/admin/articles", {
        method: articleId ? "PATCH" : "POST",
        body: JSON.stringify({
          slug: form.slug,
          title: form.title,
          excerpt: form.excerpt || undefined,
          coverMediaId: form.cover[0]?.id ?? null,
          isPublished: form.isPublished,
          isAbout: form.isAbout,
          sortOrder: Number(form.sortOrder),
          sections: form.sections.map((section) => ({
            layout: section.layout,
            markdown: section.markdown,
            mediaId: section.layout === "SPLIT" ? section.media?.id ?? null : null,
            mediaSide: section.mediaSide,
            mediaShare: section.mediaShare,
          })),
          productIds: form.productIds,
        }),
      }),
    onSuccess: (saved) => {
      client.invalidateQueries({ queryKey: ["admin", "articles"] });
      if (!articleId) router.replace(`/admin/articles/${saved.id}`);
    },
  });

  const productOptions = (products.data ?? []).map((product) => ({
    value: product.id,
    label: product.name,
    keywords: product.slug,
  }));
  for (const related of article.data?.relatedProducts ?? []) {
    if (!productOptions.some((option) => option.value === related.id)) {
      productOptions.push({
        value: related.id,
        label: related.name,
        keywords: related.slug,
      });
    }
  }

  const errorLines =
    save.error instanceof ApiError
      ? save.error.details
      : save.isError
        ? ["ذخیره نشد"]
        : [];

  if (articleId && article.isLoading) {
    return (
      <section className="admin-page">
        <p className="admin-empty panel">در حال خواندن مقاله…</p>
      </section>
    );
  }

  if (articleId && article.isError) {
    return (
      <section className="admin-page">
        <p className="notice">مقاله پیدا نشد.</p>
        <Link href="/admin/articles">بازگشت</Link>
      </section>
    );
  }

  return (
    <section className="admin-page">
      <header className="admin-list-bar panel admin-editor-bar">
        <div className="admin-list-bar-top">
          <h1>{articleId ? "ویرایش مقاله" : "مقاله تازه"}</h1>
          <div className="admin-inline-actions">
            <Link href="/admin/articles" className="admin-ghost">
              بازگشت
            </Link>
            <button type="submit" form="article-form" className="wax-seal wax-seal--sm" disabled={save.isPending}>
              {save.isPending ? "در حال ذخیره" : "ذخیره"}
            </button>
          </div>
        </div>
        {errorLines.length ? (
          <div className="notice">
            {errorLines.length === 1 ? (
              errorLines[0]
            ) : (
              <ul>
                {errorLines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </header>

      <form
        id="article-form"
        className="admin-article-form"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <div className="panel admin-article-meta">
          <label className="admin-field">
            عنوان
            <input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
          </label>
          <label className="admin-field">
            slug
            <input
              dir="auto"
              value={form.slug}
              onChange={(event) => setForm({ ...form, slug: event.target.value })}
              onBlur={(event) => {
                const next = normalizeSlug(event.target.value);
                if (next) setForm({ ...form, slug: next });
              }}
            />
          </label>
          <label className="admin-field form-row--wide">
            خلاصه
            <input value={form.excerpt} onChange={(event) => setForm({ ...form, excerpt: event.target.value })} />
          </label>
          <label className="admin-check">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={(event) => setForm({ ...form, isPublished: event.target.checked })}
            />
            انتشار در فروشگاه
          </label>
          <label className="admin-check form-row--wide">
            <input
              type="checkbox"
              checked={form.isAbout}
              onChange={(event) => setForm({ ...form, isAbout: event.target.checked })}
            />
            صفحهٔ درباره ما
          </label>
          <p className="field-hint form-row--wide">فقط یک مقاله می‌تواند درباره ما باشد. انتخاب این یکی، قبلی را برمی‌دارد و در سربرگ و پاورقی با نام درباره ما می‌آید.</p>
          <ListingMediaField
            max={1}
            label="جلد"
            hint="تصویر کارت مقاله و بالای صفحه. جدا از تصویرهای داخل متن است."
            value={form.cover}
            onChange={(cover) => setForm({ ...form, cover })}
          />
        </div>

        <div className="panel admin-article-sections">
          <h2 className="admin-section-title">بخش‌ها</h2>
          <p className="field-hint">هر بخش یا یک ستون متن است یا تصویر پرتره کنار متن. تصویر داخل متن را با دکمهٔ درج از کتابخانه بگذارید.</p>
          {form.sections.map((section, index) => (
            <article key={section.key} className="admin-option-card">
              <div className="admin-card-row">
                <strong>بخش {index + 1}</strong>
                <div className="admin-inline-actions">
                  <button type="button" disabled={index === 0} onClick={() => moveSection(index, -1)}>
                    بالا
                  </button>
                  <button
                    type="button"
                    disabled={index === form.sections.length - 1}
                    onClick={() => moveSection(index, 1)}
                  >
                    پایین
                  </button>
                  <button
                    type="button"
                    className="is-danger"
                    onClick={() =>
                      setForm({ ...form, sections: form.sections.filter((row) => row.key !== section.key) })
                    }
                  >
                    حذف
                  </button>
                </div>
              </div>
              <div className="admin-kind-tabs admin-kind-tabs--2">
                {(["SINGLE", "SPLIT"] as const).map((layout) => (
                  <button
                    key={layout}
                    type="button"
                    className={section.layout === layout ? "is-on" : ""}
                    onClick={() => patchSection(section.key, { layout })}
                  >
                    {ARTICLE_SECTION_LAYOUT_LABELS[layout]}
                  </button>
                ))}
              </div>
              {section.layout === "SPLIT" ? (
                <>
                  <ListingMediaField
                    max={1}
                    label="تصویر ستون"
                    hint="سمت شروع در فارسی سمت راست است. برای پرتره پهنای ۲۰٪ یا ۳۰٪ مناسب‌تر است."
                    value={section.media ? [section.media] : []}
                    onChange={(items) => patchSection(section.key, { media: items[0] ?? null })}
                  />
                  <label className="admin-field">
                    سمت تصویر
                    <select
                      value={section.mediaSide}
                      onChange={(event) =>
                        patchSection(section.key, { mediaSide: event.target.value as ArticleMediaSide })
                      }
                    >
                      {Object.entries(ARTICLE_MEDIA_SIDE_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="admin-field">
                    پهنای تصویر
                    <select
                      value={section.mediaShare}
                      onChange={(event) =>
                        patchSection(section.key, { mediaShare: Number(event.target.value) as ArticleMediaShare })
                      }
                    >
                      {ARTICLE_MEDIA_SHARES.map((share) => (
                        <option key={share} value={share}>
                          {share}٪
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              ) : null}
              <AdminMarkdownField
                label="متن"
                value={section.markdown}
                onChange={(markdown) => patchSection(section.key, { markdown })}
              />
            </article>
          ))}
          <div className="admin-inline-actions">
            <button type="button" className="admin-ghost" onClick={() => setForm({ ...form, sections: [...form.sections, newSection("SINGLE")] })}>
              افزودن متن یک‌ستونه
            </button>
            <button type="button" className="admin-ghost" onClick={() => setForm({ ...form, sections: [...form.sections, newSection("SPLIT")] })}>
              افزودن تصویر + متن
            </button>
          </div>
        </div>

        <div className="panel admin-article-related">
          <h2 className="admin-section-title">کالاهای مرتبط</h2>
          <AdminSearchPick
            multiple
            options={productOptions}
            values={form.productIds}
            onChange={(productIds) => setForm({ ...form, productIds })}
            placeholder="جستجوی کالا"
          />
        </div>
      </form>
    </section>
  );
}
