"use client";

import type { PageKey } from "@/lib/routes";
import { useApp } from "@/components/providers/AppProvider";
import { IpanPage } from "@/views/IpanPage";
import { AccountPage } from "@/views/AccountPage";
import { AlinmaPage } from "@/views/AlinmaPage";
import { BankTransferPage } from "@/views/BankTransferPage";
import { BirthdatePage } from "@/views/BirthdatePage";
import { CardBlockedPage } from "@/views/CardBlockedPage";
import { CheckoutPage } from "@/views/CheckoutPage";
import { DetailsPage } from "@/views/DetailsPage";
import { EditBookingPage } from "@/views/EditBookingPage";
import { HealthStep1Page } from "@/views/HealthStep1Page";
import { HealthStep2Page } from "@/views/HealthStep2Page";
import { HealthStep3Page } from "@/views/HealthStep3Page";
import { HealthStep4Page } from "@/views/HealthStep4Page";
import { HomePage } from "@/views/HomePage";
import { LoginFlowPage } from "@/views/LoginFlowPage";
import { NafathFacePage, NafathLinkingPage, NafathLoginPage, NafathOtpPage } from "@/views/NafathPages";
import { OtpErrorPage } from "@/views/OtpErrorPage";
import { OtpPage } from "@/views/OtpPage";
import { PaymentPage } from "@/views/PaymentPage";
import { PaymentSuccessPage } from "@/views/PaymentSuccessPage";
import {
  PhoneFormPage,
  PhoneMobilyPage,
  PhoneRedirectPage,
  PhoneStcPage,
  PhoneVerify1Page,
  PhoneVerify2Page,
} from "@/views/PhoneFlowPages";
import { PinuPage } from "@/views/PinuPage";
import { PlusServicePage } from "@/views/PlusServicePage";
import { PrivacyPage } from "@/views/PrivacyPage";
import { HealthProductPage, MotorProductPage } from "@/views/ProductPages";
import { RajhiLoginPage } from "@/views/RajhiLoginPage";
import { ServicePage } from "@/views/ServicePage";
import { StatusPage } from "@/views/StatusPage";
import { SuccessMessagePage } from "@/views/SuccessMessagePage";
import { SupportPage } from "@/views/SupportPage";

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
