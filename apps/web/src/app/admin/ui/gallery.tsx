"use client";

import { useState, type ReactNode } from "react";
import { BellIcon, ChevronLeftIcon, PlusIcon, SearchIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertAction, AlertTitle } from "@/components/admin-ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/admin-ui/alert-dialog";
import { Avatar, AvatarFallback } from "@/components/admin-ui/avatar";
import { Badge } from "@/components/admin-ui/badge";
import { Button } from "@/components/admin-ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/admin-ui/card";
import { Checkbox } from "@/components/admin-ui/checkbox";
import { Counter } from "@/components/admin-ui/counter";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/admin-ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/admin-ui/dropdown-menu";
import { Input } from "@/components/admin-ui/input";
import { Label } from "@/components/admin-ui/label";
import { MarkdownEditor } from "@/components/admin-ui/markdown-editor";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/admin-ui/pagination";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/admin-ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/admin-ui/radio-group";
import { RadioOption } from "@/components/admin-ui/radio-option";
import { ScrollArea } from "@/components/admin-ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/admin-ui/select";
import { Separator } from "@/components/admin-ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/admin-ui/sheet";
import { Skeleton } from "@/components/admin-ui/skeleton";
import { Switch } from "@/components/admin-ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/admin-ui/table";
import { Tabs, TabsContent, TabsCount, TabsList, TabsTrigger } from "@/components/admin-ui/tabs";
import { Textarea } from "@/components/admin-ui/textarea";
import { Toggle } from "@/components/admin-ui/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/admin-ui/tooltip";

const SAMPLE_MARKDOWN = `# درباره ما

### به کلبه جادویی خوش آمدید ✨

کلبه جادویی از عشق به **هنر، سرامیک، داستان‌های فانتزی و چیزهای کوچک و دوست‌داشتنی** شکل گرفت؛ جایی برای پیدا کردن محصولاتی که حس متفاوتی به روزمرگی اضافه می‌کنند.
`;

function Section({
  title,
  figma,
  children,
}: {
  title: string;
  figma?: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-3">
      <header className="grid gap-1">
        <h2 className="text-lg font-medium text-foreground">{title}</h2>
        {figma ? <p className="text-sm text-muted-foreground">{figma}</p> : null}
      </header>
      <div className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">{children}</div>
    </section>
  );
}

function TablePager() {
  return (
    <Pagination>
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious href="#" />
        </PaginationItem>
        <PaginationItem>
          <PaginationLink href="#" isActive>
            ۱
          </PaginationLink>
        </PaginationItem>
        <PaginationItem>
          <PaginationLink href="#">۲</PaginationLink>
        </PaginationItem>
        <PaginationItem>
          <PaginationLink href="#">۳</PaginationLink>
        </PaginationItem>
        <PaginationItem>
          <PaginationLink href="#">۴</PaginationLink>
        </PaginationItem>
        <PaginationItem>
          <PaginationLink href="#">۵</PaginationLink>
        </PaginationItem>
        <PaginationItem>
          <PaginationEllipsis />
        </PaginationItem>
        <PaginationItem>
          <PaginationNext href="#" />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}

export function AdminUiGallery() {
  const [markdown, setMarkdown] = useState(SAMPLE_MARKDOWN);

  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-6 py-10">
      <header className="grid gap-2">
        <p className="text-sm font-medium text-primary">کیت رابط ادمین</p>
        <h1 className="text-3xl font-medium tracking-tight text-foreground">نمونه‌های shadcn</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          این صفحه فقط برای پیاده‌سازی بعدی داشبورد است. استایل‌ها اینجا بارگذاری می‌شوند و روی فروشگاه یا
          صفحات فعلی ادمین اثر نمی‌گذارند. توکن‌ها از Figma magic-cottage-frontend آمده‌اند.
        </p>
      </header>

      <Section title="دکمه" figma="MC / Button · اصلی، ثانویه، خطر">
        <div className="flex flex-wrap items-center gap-3">
          <Button>
            <PlusIcon data-icon="inline-start" />
            افزودن محصول
          </Button>
          <Button variant="outline">انصراف</Button>
          <Button variant="secondary">ثانویه</Button>
          <Button variant="destructive">حذف</Button>
          <Button variant="ghost">شبح</Button>
          <Button variant="link">پیوند</Button>
          <Button size="sm">کوچک</Button>
          <Button size="lg">بزرگ</Button>
          <Button size="icon" aria-label="اعلان">
            <BellIcon />
          </Button>
        </div>
      </Section>

      <Section title="فیلد جستجو و فرم" figma="MC / Search Field · MC / Form Field · MC / Input Control">
        <div className="grid max-w-md gap-4">
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pr-8" placeholder="جستجو در نام مجموعه" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="product-name">نام محصول</Label>
            <Input id="product-name" defaultValue="ماگ سرامیک طلوع" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="notes">توضیح</Label>
            <Textarea id="notes" placeholder="یادداشت داخلی…" />
          </div>
        </div>
      </Section>

      <Section title="ویرایشگر مارک‌داون" figma="MC / Input Control · Rich Text">
        <MarkdownEditor required value={markdown} onChange={setMarkdown} />
      </Section>

      <Section title="انتخاب و فیلتر" figma="MC / Filter Select · MC / Select Control">
        <div className="flex flex-wrap items-end gap-3">
          <div className="grid gap-2">
            <Label>وضعیت</Label>
            <Select defaultValue="all">
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">همه وضعیت‌ها</SelectItem>
                <SelectItem value="active">فعال</SelectItem>
                <SelectItem value="draft">ناموجود</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Popover>
            <PopoverTrigger render={<Button variant="outline" />}>بازه زمانی</PopoverTrigger>
            <PopoverContent className="w-56 p-3 text-sm text-muted-foreground">
              تقویم جلالی بعداً اینجا وصل می‌شود.
            </PopoverContent>
          </Popover>
        </div>
      </Section>

      <Section title="کلید، چک‌باکس و رادیو" figma="MC / Toggle · MC / Checkbox · MC / Radio">
        <div className="grid gap-5">
          <div className="flex items-center gap-3">
            <Switch id="notify" defaultChecked />
            <Label htmlFor="notify">اعلان پیامک</Label>
          </div>
          <div className="flex items-center gap-3">
            <Checkbox id="select-row" defaultChecked />
            <Label htmlFor="select-row">انتخاب ردیف</Label>
          </div>
          <RadioGroup defaultValue="website" className="max-w-xs">
            <div className="flex items-center gap-2">
              <RadioGroupItem id="ch-web" value="website" />
              <Label htmlFor="ch-web">وبسایت</Label>
            </div>
            <div className="flex items-center gap-2">
              <RadioGroupItem id="ch-ig" value="instagram" />
              <Label htmlFor="ch-ig">اینستاگرام</Label>
            </div>
          </RadioGroup>
          <div className="flex gap-2">
            <Toggle aria-label="فیلتر فعال" defaultPressed>
              فعال
            </Toggle>
            <Toggle variant="outline" aria-label="فیلتر ناموجود">
              ناموجود
            </Toggle>
          </div>
        </div>
      </Section>

      <Section title="گزینه رادیویی جعبه‌دار" figma="MC / Radio Option · Row, Inline, error">
        <div className="grid max-w-xs gap-3">
          <RadioGroup defaultValue="unpaid">
            <RadioOption value="paid">پرداخت شده</RadioOption>
            <RadioOption value="unpaid">پرداخت نشده</RadioOption>
          </RadioGroup>
          <RadioGroup defaultValue="tipax" className="flex flex-col items-end gap-2">
            <RadioOption variant="plain" value="tipax">
              تیپاکس
            </RadioOption>
            <RadioOption variant="plain" value="post">
              پست
            </RadioOption>
          </RadioGroup>
          <RadioGroup defaultValue="tipax-inline">
            <RadioOption variant="inline" value="tipax-inline">
              تیپاکس
            </RadioOption>
          </RadioGroup>
          <RadioGroup defaultValue="unpaid-error">
            <RadioOption variant="error" value="unpaid-error">
              پرداخت نشده
            </RadioOption>
          </RadioGroup>
        </div>
      </Section>

      <Section title="شمارنده" figma="MC / Table Cell / Quantity / Stepper">
        <Counter defaultValue={1} min={0} max={99} />
      </Section>

      <Section title="نشان وضعیت" figma="MC / Status Badge">
        <div className="flex flex-wrap gap-2">
          <Badge>پیش‌فرض</Badge>
          <Badge variant="secondary">ثانویه</Badge>
          <Badge variant="outline">خط‌دار</Badge>
          <Badge variant="destructive">ناموجود</Badge>
          <Badge className="bg-success-foreground text-success">فعال</Badge>
          <Badge className="bg-warning-foreground text-warning">آستانه</Badge>
        </div>
      </Section>

      <Section title="کارت شاخص" figma="MC / KPI Card · MC / Insight Card">
        <div className="grid gap-3 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardDescription>فروش امروز</CardDescription>
              <CardTitle className="text-2xl">۶,۴۳۰,۰۰۰ تومان</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-success">نسبت به دیروز ۱۲٪</CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>سفارش‌های نیازمند پیگیری</CardDescription>
              <CardTitle className="text-2xl">۷</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">۳ سفارش تأخیر ارسال دارند.</CardContent>
          </Card>
        </div>
      </Section>

      <Section title="هشدار" figma="MC / Alert">
        <Alert>
          <TriangleAlertIcon />
          <AlertTitle>۵ محصول در آستانه اتمام موجودی هستند</AlertTitle>
          <AlertAction>
            <ChevronLeftIcon className="size-4" />
          </AlertAction>
        </Alert>
      </Section>

      <Section title="زبانه‌ها" figma="MC / Status Tab · MC / Period Tab">
        <div className="grid gap-6">
          <Tabs defaultValue="all">
            <TabsList variant="status">
              <TabsTrigger value="all">
                همه سفارش‌ها
                <TabsCount>۸۶</TabsCount>
              </TabsTrigger>
              <TabsTrigger value="new">
                جدید
                <TabsCount>۱۲</TabsCount>
              </TabsTrigger>
              <TabsTrigger value="processing">
                در حال پردازش
                <TabsCount>۱۴</TabsCount>
              </TabsTrigger>
              <TabsTrigger value="ready">
                آماده ارسال
                <TabsCount>۸</TabsCount>
              </TabsTrigger>
              <TabsTrigger value="cancelled">
                لغو شده
                <TabsCount>۴</TabsCount>
              </TabsTrigger>
            </TabsList>
            <TabsContent value="all">همه سفارش‌ها در جدول زیر می‌آیند.</TabsContent>
            <TabsContent value="new">سفارش‌های جدید.</TabsContent>
            <TabsContent value="processing">سفارش‌های در حال پردازش.</TabsContent>
            <TabsContent value="ready">سفارش‌های آماده ارسال.</TabsContent>
            <TabsContent value="cancelled">سفارش‌های لغو شده.</TabsContent>
          </Tabs>
          <Tabs defaultValue="7d">
            <TabsList variant="period">
              <TabsTrigger value="7d">۷ روز</TabsTrigger>
              <TabsTrigger value="year">امسال</TabsTrigger>
            </TabsList>
            <TabsContent value="7d">بازه ۷ روز.</TabsContent>
            <TabsContent value="year">بازه امسال.</TabsContent>
          </Tabs>
        </div>
      </Section>

      <Section title="جدول" figma="MC / Table · MC / Pagination Control">
        <div className="overflow-hidden rounded-xl border border-border bg-background">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-start">نام مجموعه</TableHead>
                <TableHead className="text-start">موجودی</TableHead>
                <TableHead className="text-start">وضعیت</TableHead>
                <TableHead className="text-start">تعداد</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell>کریستالی</TableCell>
                <TableCell>۱۸۶</TableCell>
                <TableCell>
                  <Badge className="bg-success-foreground text-success">فعال</Badge>
                </TableCell>
                <TableCell>
                  <Counter defaultValue={1} />
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell>پری سحرآمیز</TableCell>
                <TableCell>۵۱</TableCell>
                <TableCell>
                  <Badge variant="destructive">ناموجود</Badge>
                </TableCell>
                <TableCell>
                  <Counter defaultValue={2} />
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell>طلوع</TableCell>
                <TableCell>۲۴</TableCell>
                <TableCell>
                  <Badge className="bg-warning-foreground text-warning">آستانه</Badge>
                </TableCell>
                <TableCell>
                  <Counter defaultValue={3} />
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-3 py-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>مورد در هر صفحه</span>
              <Select defaultValue="10">
                <SelectTrigger className="h-8 w-16">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">۱۰</SelectItem>
                  <SelectItem value="20">۲۰</SelectItem>
                  <SelectItem value="50">۵۰</SelectItem>
                </SelectContent>
              </Select>
              <span>نمایش</span>
            </div>
            <TablePager />
          </div>
        </div>
      </Section>

      <Section title="صفحه‌بندی" figma="MC / Pagination Control">
        <TablePager />
      </Section>

      <Section title="گفتگو" figma="MC / Dialog">
        <div className="flex flex-wrap gap-3">
          <Dialog>
            <DialogTrigger render={<Button />}>تأیید تغییر وضعیت</DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>تأیید تغییر وضعیت</DialogTitle>
                <DialogDescription>آیا از تغییر وضعیت سفارش مطمئن هستید؟</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>انصراف</DialogClose>
                <DialogClose render={<Button />}>بله، تغییر بده</DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <AlertDialog>
            <AlertDialogTrigger render={<Button variant="destructive" />}>حذف مجموعه</AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>این مجموعه حذف شود؟</AlertDialogTitle>
                <AlertDialogDescription>این کار قابل بازگشت نیست.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>انصراف</AlertDialogCancel>
                <AlertDialogAction>حذف</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </Section>

      <Section title="منو، شیت و راهنما" figma="MC / Action Control · Sidebar">
        <div className="flex flex-wrap items-center gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>عملیات</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>ویرایش</DropdownMenuItem>
              <DropdownMenuItem>کپی</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">حذف</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Sheet>
            <SheetTrigger render={<Button variant="secondary" />}>ناوبری</SheetTrigger>
            <SheetContent side="right">
              <SheetHeader>
                <SheetTitle>کلبه همه‌چی فروشی</SheetTitle>
                <SheetDescription>نمونه نوار کناری داشبورد</SheetDescription>
              </SheetHeader>
            </SheetContent>
          </Sheet>
          <Tooltip>
            <TooltipTrigger render={<Button size="icon" variant="outline" />}>
              <BellIcon />
            </TooltipTrigger>
            <TooltipContent>اعلان‌ها</TooltipContent>
          </Tooltip>
          <Avatar>
            <AvatarFallback>م</AvatarFallback>
          </Avatar>
        </div>
      </Section>

      <Section title="اسکلتون و جداکننده">
        <div className="grid max-w-sm gap-3">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-20 w-full" />
          <Separator />
          <ScrollArea className="h-24 rounded-lg border p-3 text-sm text-muted-foreground">
            این ناحیه اسکرول برای فهرست‌های بلند در پنل جزئیات سفارش است.
            <div className="h-24" />
          </ScrollArea>
        </div>
      </Section>
    </div>
  );
}
