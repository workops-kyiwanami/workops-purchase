class GraphqlController < ApplicationController
  def execute
    result = PurchaseSchema.execute(
      params[:query],
      variables: variables(params[:variables]),
      operation_name: params[:operationName],
      context: { current_user: current_user }
    )
    render json: result
  end

  private

  def variables(raw)
    case raw
    when String then raw.present? ? JSON.parse(raw) : {}
    when ActionController::Parameters then raw.to_unsafe_h
    when Hash then raw
    else {}
    end
  end
end
