import { JSX, useMemo } from "react";
import { useSelector } from "react-redux";
import { useParams } from "react-router-dom";
import { ApiResponseErrorInfo } from "../../error-handling";
import { Loading } from "../../loading";
import {
  makeSelectReportForSurveyResponseByResponseIdAndName,
  useFetchSurveyResponseByIdQuery,
} from "../store/survey-responses.api";
import { MedicineWheelSurveyReport } from "./custom-presenters";
import { DefaultSurveyReportPresenter } from "./default-survey-report.presenter";

export const SurveyResponseReportDetailPage = (): JSX.Element => {
  const { id: surveyResponseRecordId, reportName } = useParams();

  const { data, error, isLoading } = useFetchSurveyResponseByIdQuery(
    surveyResponseRecordId || "",
  );

  const selectReport = useMemo(
    () =>
      makeSelectReportForSurveyResponseByResponseIdAndName(
        surveyResponseRecordId || "",
        reportName || "",
      ),
    [surveyResponseRecordId, reportName],
  );

  const report = useSelector(selectReport);

  if (error) {
    return <ApiResponseErrorInfo error={error} />;
  }

  if (isLoading || !data) {
    return <Loading />;
  }

  if (!report) {
    return <Loading />;
  }

  if (report.name === "medicine wheel") {
    return <MedicineWheelSurveyReport report={report} />;
  }

  return <DefaultSurveyReportPresenter report={report} />;
};
