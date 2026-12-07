# 申請の購買状況を決め直し、変わっていれば WorkOps に知らせる。
class NotifyPurchaseStatusJob < ApplicationJob
  retry_on Workops::ApiClient::Error, wait: :polynomially_longer, attempts: 10

  def perform(arrangement_request_id)
    request = ArrangementRequest.find(arrangement_request_id)
    status = Purchasing::PurchaseStatus.of(request)
    return if status == request.purchase_status

    Workops::ApiClient.from_env.update_purchase_status(request.company_id, request.request_id, status)
    request.update!(purchase_status: status)
  end
end
