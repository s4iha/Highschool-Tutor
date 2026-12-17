/** @jest-environment jsdom */
import "@testing-library/jest-dom";
import React from "react";
import fs from "fs";
import path from "path";
import { render, screen } from "@testing-library/react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

describe("Mobile Modal Gutters & Viewport Scroll Containment (US3)", () => {
  it("DialogContent renders mobile gutter classes (calc(100vw-2rem)), height cap (calc(100dvh-2rem)), overflow-y-auto, and p-4 sm:p-6", () => {
    render(
      <Dialog open={true}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Study Mode</DialogTitle>
          </DialogHeader>
          <p>Content</p>
        </DialogContent>
      </Dialog>
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog.className).toContain("max-sm:w-[calc(100vw-2rem)]");
    expect(dialog.className).toContain("max-sm:max-w-[calc(100vw-2rem)]");
    expect(dialog.className).toContain("max-h-[calc(100dvh-2rem)]");
    expect(dialog.className).toContain("overflow-y-auto");
    expect(dialog.className).toContain("p-4 sm:p-6");
  });

  it("AlertDialogContent renders mobile gutter classes, height cap, overflow-y-auto, and p-4 sm:p-6", () => {
    render(
      <AlertDialog open={true}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Action</AlertDialogTitle>
          </AlertDialogHeader>
        </AlertDialogContent>
      </AlertDialog>
    );

    const popup = document.querySelector('[data-slot="alert-dialog-content"]');
    expect(popup).not.toBeNull();
    expect(popup?.className).toContain("max-sm:w-[calc(100vw-2rem)]");
    expect(popup?.className).toContain("max-sm:max-w-[calc(100vw-2rem)]");
    expect(popup?.className).toContain("max-h-[calc(100dvh-2rem)]");
    expect(popup?.className).toContain("overflow-y-auto");
    expect(popup?.className).toContain("p-4 sm:p-6");
  });

  it("Study Mode and sibling modal consumers avoid unprefixed edge-to-edge overrides and include pr-8 close clearance", () => {
    const lessonListSrc = fs.readFileSync(
      path.join(process.cwd(), "features/curriculum/components/LessonList.tsx"),
      "utf-8"
    );
    const readerSrc = fs.readFileSync(
      path.join(process.cwd(), "features/curriculum/components/LessonReaderView.tsx"),
      "utf-8"
    );

    expect(lessonListSrc).toContain('className="sm:max-w-lg rounded-3xl p-4 sm:p-6"');
    expect(lessonListSrc).toContain('<DialogHeader className="space-y-2 pr-8">');
    expect(readerSrc).toContain('className="sm:max-w-lg rounded-3xl p-4 sm:p-6"');
    expect(readerSrc).toContain('<DialogHeader className="space-y-2 pr-8">');

    const siblingFiles = [
      "features/admin/components/announcements/AnnouncementModal.tsx",
      "features/admin/components/quiz-config/QuizQuestionForm.tsx",
      "features/admin/components/students/AdminEnrollStudentModal.tsx",
      "features/auth/components/OnboardingModal.tsx",
      "features/billing/components/AuthInterceptDialog.tsx",
      "features/billing/components/PaymentCelebrationDialog.tsx",
      "shared/components/ConfirmDialog.tsx",
    ];

    for (const rel of siblingFiles) {
      const src = fs.readFileSync(path.join(process.cwd(), rel), "utf-8");
      const contentMatch = src.match(/<(?:DialogContent|AlertDialogContent)[\s\S]*?>/);
      expect(contentMatch).not.toBeNull();
      const tag = contentMatch?.[0] ?? "";
      expect(tag).not.toMatch(/\bw-full\b(?<!sm:w-full)/);
      expect(tag).not.toMatch(/(?<!sm:)\bmax-w-(?:md|lg|xl)\b/);
    }
  });
});
