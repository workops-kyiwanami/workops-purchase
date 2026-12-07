# WorkOps の承認（会社ID・申請ID）を SQS から取り出し、手配待ちにする。定期ジョブとして1分ごとに動く。
class ReceiveApprovalsJob < ApplicationJob
  MAX_BATCHES = 10

  def perform(sqs: Aws::SQS::Client.new, queue_url: ENV.fetch("APPROVAL_QUEUE_URL"), api_client: Workops::ApiClient.default)
    MAX_BATCHES.times do
      messages = sqs.receive_message(queue_url: queue_url, max_number_of_messages: 10, wait_time_seconds: 1).messages
      break if messages.empty?

      messages.each do |message|
        receive(message, api_client)
        sqs.delete_message(queue_url: queue_url, receipt_handle: message.receipt_handle)
      end
    end
  end

  private

  def receive(message, api_client)
    body = JSON.parse(message.body)
    company_id = body.fetch("companyId")
    request_id = body.fetch("requestId")
    # 同じ承認が二度届いても、手配待ちは1件だけ。
    return if ArrangementRequest.exists?(company_id: company_id, request_id: request_id)

    detail = api_client.find_request(company_id, request_id)
    asset = detail["relatedAsset"]
    ArrangementRequest.create!(
      company_id: company_id, request_id: request_id, title: detail.fetch("title"), content: detail["content"],
      requester_name: detail.fetch("requesterName"), request_type_name: detail.fetch("requestTypeName"),
      approved_at: detail["approvedAt"], related_asset_code: asset&.fetch("code"), related_asset_name: asset&.fetch("name")
    )
  rescue Workops::ApiClient::NotFound
    Rails.logger.warn("approval skipped: request not found company_id=#{company_id} request_id=#{request_id}")
  end
end
