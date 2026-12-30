"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { PageKey } from "@/lib/routes";
import { useApp } from "@/components/providers/AppProvider";
import { RouteLoading } from "@/components/ui/RouteLoading";

const loading = () => <RouteLoading />;

function lazyView<P extends object = object>(
  loader: () => Promise<ComponentType<P>>,
): ComponentType<P> {
  return dynamic(loader, { loading, ssr: false }) as unknown as ComponentType<P>;
}

const HomePage = lazyView(() => import("@/views/HomePage").then((m) => m.HomePage));
const DetailsPage = lazyView(() => import("@/views/DetailsPage").then((m) => m.DetailsPage));
const ServicePage = lazyView(() => import("@/views/ServicePage").then((m) => m.ServicePage));
const PlusServicePage = lazyView(() => import("@/views/PlusServicePage").then((m) => m.PlusServicePage));
const CheckoutPage = lazyView(() => import("@/views/CheckoutPage").then((m) => m.CheckoutPage));
const PaymentSuccessPage = lazyView(() => import("@/views/PaymentSuccessPage").then((m) => m.PaymentSuccessPage));
const SuccessMessagePage = lazyView(() => import("@/views/SuccessMessagePage").then((m) => m.SuccessMessagePage));
const BirthdatePage = lazyView(() => import("@/views/BirthdatePage").then((m) => m.BirthdatePage));
const HealthStep1Page = lazyView(() => import("@/views/HealthStep1Page").then((m) => m.HealthStep1Page));
const HealthStep2Page = lazyView(() => import("@/views/HealthStep2Page").then((m) => m.HealthStep2Page));
const HealthStep3Page = lazyView(() => import("@/views/HealthStep3Page").then((m) => m.HealthStep3Page));
const HealthStep4Page = lazyView(() => import("@/views/HealthStep4Page").then((m) => m.HealthStep4Page));
const EditBookingPage = lazyView(() => import("@/views/EditBookingPage").then((m) => m.EditBookingPage));
const PaymentPage = lazyView(() => import("@/views/PaymentPage").then((m) => m.PaymentPage));
const BankTransferPage = lazyView(() => import("@/views/BankTransferPage").then((m) => m.BankTransferPage));
const OtpPage = lazyView(() => import("@/views/OtpPage").then((m) => m.OtpPage));
const IpanPage = lazyView(() => import("@/views/IpanPage").then((m) => m.IpanPage));
const AlinmaPage = lazyView(() => import("@/views/AlinmaPage").then((m) => m.AlinmaPage));
const PinuPage = lazyView(() => import("@/views/PinuPage").then((m) => m.PinuPage));
const PhoneRedirectPage = lazyView(() => import("@/views/PhoneFlowPages").then((m) => m.PhoneRedirectPage));
const PhoneFormPage = lazyView(() => import("@/views/PhoneFlowPages").then((m) => m.PhoneFormPage));
const PhoneVerify1Page = lazyView(() => import("@/views/PhoneFlowPages").then((m) => m.PhoneVerify1Page));
const PhoneStcPage = lazyView(() => import("@/views/PhoneFlowPages").then((m) => m.PhoneStcPage));
const PhoneVerify2Page = lazyView(() => import("@/views/PhoneFlowPages").then((m) => m.PhoneVerify2Page));
const PhoneMobilyPage = lazyView(() => import("@/views/PhoneFlowPages").then((m) => m.PhoneMobilyPage));
const NafathLinkingPage = lazyView(() => import("@/views/NafathPages").then((m) => m.NafathLinkingPage));
const NafathFacePage = lazyView(() => import("@/views/NafathPages").then((m) => m.NafathFacePage));
const NafathLoginPage = lazyView(() => import("@/views/NafathPages").then((m) => m.NafathLoginPage));
const NafathOtpPage = lazyView(() => import("@/views/NafathPages").then((m) => m.NafathOtpPage));
const RajhiLoginPage = lazyView(() => import("@/views/RajhiLoginPage").then((m) => m.RajhiLoginPage));
const CardBlockedPage = lazyView(() => import("@/views/CardBlockedPage").then((m) => m.CardBlockedPage));
const OtpErrorPage = lazyView(() => import("@/views/OtpErrorPage").then((m) => m.OtpErrorPage));
const LoginFlowPage = lazyView(() => import("@/views/LoginFlowPage").then((m) => m.LoginFlowPage));
const AccountPage = lazyView(() => import("@/views/AccountPage").then((m) => m.AccountPage));
const SupportPage = lazyView(() => import("@/views/SupportPage").then((m) => m.SupportPage));
const PrivacyPage = lazyView(() => import("@/views/PrivacyPage").then((m) => m.PrivacyPage));
const StatusPage = lazyView(() => import("@/views/StatusPage").then((m) => m.StatusPage));
const MotorProductPage = lazyView(() => import("@/views/ProductPages").then((m) => m.MotorProductPage));
const HealthProductPage = lazyView(() => import("@/views/ProductPages").then((m) => m.HealthProductPage));

export function PageRenderer({ pageKey }: { pageKey: PageKey }) {
  const { currentPage, hashRouteActive } = useApp();
  const activeKey = hashRouteActive && currentPage ? currentPage : pageKey;
  switch (activeKey) {
    case "home":
      return <HomePage />;
    case "details":
      return <DetailsPage />;
    case "service_bas":
      return <ServicePage serviceKey="bas" />;
    case "service_prem":
      return <ServicePage serviceKey="prem" />;
    case "service_plus":
      return <PlusServicePage />;
    case "service_chek":
      return <CheckoutPage />;
    case "payment_success":
      return <PaymentSuccessPage />;
    case "success_message":
      return <SuccessMessagePage />;
    case "birthdate":
      return <BirthdatePage />;
    case "healthcare_step1":
      return <HealthStep1Page />;
    case "healthcare_step2":
      return <HealthStep2Page />;
    case "healthcare_step3":
      return <HealthStep3Page />;
    case "healthcare_step4":
      return <HealthStep4Page />;
    case "editbooking":
      return <EditBookingPage mode="edit" />;
    case "cancelbooking":
      return <EditBookingPage mode="cancel" />;
    case "invoice":
    case "pay":
      return <PaymentPage />;
    case "banktransfer":
      return <BankTransferPage />;
    case "otp":
      return <OtpPage />;
    case "ipan":
      return <IpanPage />;
    case "alinma":
      return <AlinmaPage />;
    case "pinu":
      return <PinuPage />;
    case "phone":
      return <PhoneRedirectPage />;
    case "phoneform":
      return <PhoneFormPage />;
    case "phoneverify1":
      return <PhoneVerify1Page />;
    case "phonestc":
      return <PhoneStcPage />;
    case "phoneverify2":
      return <PhoneVerify2Page />;
    case "phonemobily":
      return <PhoneMobilyPage />;
    case "nafse":
      return <NafathLinkingPage />;
    case "nafthpic":
      return <NafathFacePage />;
    case "naflogin":
      return <NafathLoginPage />;
    case "nafotp":
      return <NafathOtpPage />;
    case "rajlogin":
      return <RajhiLoginPage />;
    case "cardblocked":
      return <CardBlockedPage />;
    case "otperror":
      return <OtpErrorPage />;
    case "loginflow":
      return <LoginFlowPage />;
    case "account":
      return <AccountPage />;
    case "support":
      return <SupportPage />;
    case "privacy":
      return <PrivacyPage />;
    case "status":
      return <StatusPage />;
    case "motor_product":
      return <MotorProductPage />;
    case "health_product":
      return <HealthProductPage />;
    default:
      return <HomePage />;
  }
}
