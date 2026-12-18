import React from "react";
import PaymentsContent from "./Payments";
import { getVgpInformation } from "../../../../../services/mark/orochi/LokiServices";

export default function VGP() {
  return (
    <PaymentsContent
      queryService={getVgpInformation}
      reportName="VGP"
      exportPrefix="vgp"
      requiresHierarchy
    />
  );
}
