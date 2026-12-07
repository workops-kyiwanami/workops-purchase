# 購買の GraphQL スキーマ。利用者は context[:current_user]（購買の権限を持つ写し）。
class PurchaseSchema < GraphQL::Schema
  query Types::QueryType
  mutation Types::MutationType

  max_depth 12
  max_complexity 300

  rescue_from(Purchasing::Error) { |error| raise GraphQL::ExecutionError, error.message }
  rescue_from(ActiveRecord::RecordInvalid) do |error|
    raise GraphQL::ExecutionError, error.record.errors.full_messages.join("、")
  end
  rescue_from(Workops::ApiClient::Error) do |_error|
    raise GraphQL::ExecutionError, "WorkOps に送れませんでした。時間をおいてやり直してください。"
  end
end
