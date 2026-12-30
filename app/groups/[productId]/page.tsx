import { notFound } from "next/navigation";
import { getProduct, publicClient } from "@/lib/public-catalogue";
import { productImage } from "@/lib/product-image";
import { createClient, getBuyerId } from "@/lib/supabase/server";
import Header from "@/components/header";
import { Breadcrumb } from "@/components/breadcrumb";
import { MessageBoard } from "@/components/message-board";
import { GroupDetail } from "@/lib/groups";
import { GroupPageClient } from "./client";
import { ProductImageSlider } from "@/components/product-image-slider";
import { Users, Tag, Shield, Lock, BadgeCheck, Target } from "lucide-react";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const product = await getProduct((await params).productId);
  if (!product) notFound();
  const title = `${product.name} buying group | HiveBuying`;
  const description =
    product.description?.slice(0, 160) ||
    `Join other buyers interested in ${product.name} and choose your purchase timeline.`;
  const url = `/groups/${product.id}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      images: [
        product.image_url
          ? productImage(product.image_url)
          : "/hero-landscape.webp",
      ],
    },
  };
}

export default async function GroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ productId: string }>;
  searchParams: Promise<{ join?: string }>;
}) {
  const { productId } = await params;
  const { join } = await searchParams;
  const supabase = await createClient();

  // Parallelize all data fetching to reduce waterfall
  const [
    productResult,
    memberCountResult,
    authResult,
    imagesResult,
    memberData,
  ] = await Promise.all([
    getProduct(productId),
    supabase.rpc("hive_product_counts", { product_ids: [productId] }),
    getBuyerId(),
    publicClient()
      .from("product_images")
      .select("id, image_url, display_order")
      .eq("product_id", productId)
      .order("display_order"),
    getBuyerId().then(async (userId) => {
      if (!userId) return null;
      const [detail, chat] = await Promise.all([
        supabase.rpc("hive_group_detail", { pid: productId }),
        supabase.rpc("hive_chat_page", { pid: productId }),
      ]);
      if (detail.error) throw detail.error;
      return { group: detail.data as GroupDetail | null, chat: chat.data };
    }),
  ]);

  const product = productResult;
  if (!product) notFound();

  const memberCount = Number(memberCountResult.data?.[0]?.member_count || 0);
  const user = authResult;
  const productImages = imagesResult.data || [];

  const group = memberData?.group || null;
  const isMember = !!group;

  const cat = product.categories as any;

  return (
    <main className="min-h-screen bg-background pb-20 sm:pb-0">
      <Header />
      <div className="mx-auto max-w-3xl px-4 pb-12 pt-24 sm:px-6 sm:pb-16 sm:pt-28">
        <Breadcrumb
          items={[
            { label: "Explore", href: "/explore" },
            ...(cat ? [{ label: cat.name, href: `/explore/${cat.slug}` }] : []),
            { label: product.name },
          ]}
        />

        {/* Product header card */}
        <div className="mt-4 flex flex-col gap-4 rounded-2xl border-2 border-border bg-card p-5 sm:flex-row sm:p-6">
          {/* Image Slider */}
          <div className="h-56 sm:h-auto sm:min-h-[200px] sm:w-56">
            <ProductImageSlider
              images={productImages}
              productName={product.name}
              fallbackImage={product.image_url}
            />
          </div>

          {/* Info */}
          <div className="flex flex-1 flex-col justify-between">
            <div>
              <h1 className="text-2xl font-bold text-foreground">
                {product.name}
              </h1>
              {product.brand && (
                <p className="text-sm text-foreground/50">{product.brand}</p>
              )}
              {product.description && (
                <p className="mt-2 text-sm text-foreground/60">
                  {product.description}
                </p>
              )}

              {product.discount_label && (
                <div className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-amber-700">
                  <Tag className="h-4 w-4" />
                  {product.discount_label}
                </div>
              )}
            </div>

            {/* Stats */}
            <div className="mt-3 flex flex-wrap gap-3">
              <div className="flex items-center gap-1.5 rounded-full bg-accent/30 px-3 py-1 text-xs font-medium text-foreground/70">
                <Target className="h-3.5 w-3.5" />
                Target: {product.target_group_size}
              </div>
              <div className="flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700">
                <Users className="h-3.5 w-3.5" />
                {memberCount || 0} interested
              </div>
            </div>

            {/* Trust badges */}
            <div className="mt-3 flex items-center gap-3">
              <div className="flex items-center gap-1 text-xs text-foreground/40">
                <Shield className="h-3.5 w-3.5" />
                Verified
              </div>
              <div className="flex items-center gap-1 text-xs text-foreground/40">
                <Lock className="h-3.5 w-3.5" />
                Secure
              </div>
              <div className="flex items-center gap-1 text-xs text-foreground/40">
                <BadgeCheck className="h-3.5 w-3.5" />
                Trusted
              </div>
            </div>
          </div>
        </div>

        {/* Social proof */}
        <div className="mt-6 rounded-xl bg-green-50 px-5 py-3 text-center">
          <p className="text-sm font-medium text-green-800">
            {memberCount && memberCount > 0
              ? `${memberCount} ${memberCount === 1 ? "person is" : "people are"} interested in buying this product`
              : "Be the first to join this buying group!"}
          </p>
        </div>

        {/* Join CTA for non-members */}
        <GroupPageClient
          productId={productId}
          productName={product.name}
          group={group}
          autoJoin={join === "1" && !group}
          signedIn={!!user}
        />

        {/* Discussion section */}
        <div className="mt-6">
          <h2 className="mb-3 text-lg font-bold text-foreground">Discussion</h2>
          <MessageBoard
            key={group?.id || "guest"}
            productId={productId}
            initialPage={
              group && group.id === memberData?.chat?.groupId
                ? memberData?.chat
                : null
            }
            currentUserId={user}
            isMember={isMember}
            groupId={group?.id}
            canPost={
              !!group &&
              ["open", "target_reached", "coordinating"].includes(group.status)
            }
          />
        </div>
      </div>
    </main>
  );
}
