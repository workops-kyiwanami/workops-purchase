module Purchasing
  # 発注の作成・変更・発注・取消・納入完了。どの操作も版か記録を残し、申請の購買状況を知らせる。
  class OrderService
    def initialize(user)
      @user = user
    end

    def create(supplier_id:, quote_amount:, lines:)
      order = PurchaseOrder.new(company_id: @user.company_id, supplier: find_supplier(supplier_id),
                                quote_amount: quote_amount, version: 1)
      ApplicationRecord.transaction do
        build_lines(order, lines)
        order.save!
        record_version(order, "作成")
      end
      notify_statuses(order)
      order
    end

    def update(order, supplier_id:, quote_amount:, lines:, reason:)
      raise Error, "完了・取消した発注は変更できません。" unless order.draft? || order.ordered?
      raise Error, "入荷のある発注は変更できません。" if order.receipts.exists?
      raise Error, "変更の理由を入力してください。" if reason.blank?

      before = order.lines.map(&:arrangement_request)
      ApplicationRecord.transaction do
        order.lines.destroy_all
        order.assign_attributes(supplier: find_supplier(supplier_id), quote_amount: quote_amount,
                                version: order.version + 1)
        build_lines(order, lines)
        order.save!
        record_version(order, reason)
      end
      notify_statuses(order, extra: before)
      order
    end

    def place(order)
      raise Error, "作成中の発注だけを発注できます。" unless order.draft?

      order.update!(status: PurchaseOrder::ORDERED, ordered_at: Time.current)
      notify_statuses(order)
      order
    end

    # 取消は購買管理者だけ。入荷済みの分は残し、未入荷の分だけを打ち切る。
    def cancel(order, reason:)
      raise Forbidden unless @user.purchase_manager?
      raise Error, "作成中か発注済の発注だけを取消できます。" unless order.draft? || order.ordered?

      close_remaining(order, PurchaseOrderEvent::CANCEL, reason) do
        order.update!(status: PurchaseOrder::CANCELLED, cancelled_at: Time.current)
      end
    end

    # 残りを待たずに、入荷を締める。
    def complete_delivery(order, reason:)
      raise Error, "発注済の発注だけを納入完了にできます。" unless order.ordered?

      close_remaining(order, PurchaseOrderEvent::COMPLETE_DELIVERY, reason) do
        order.update!(status: PurchaseOrder::COMPLETED, completed_at: Time.current)
      end
    end

    private

    def close_remaining(order, kind, reason)
      raise Error, "理由を入力してください。" if reason.blank?

      ApplicationRecord.transaction do
        order.lines.each { |line| line.update!(closed_quantity: line.closed_quantity + line.remaining_quantity) }
        order.events.create!(company_id: order.company_id, kind: kind, reason: reason, operator: @user)
        yield
      end
      notify_statuses(order)
      order
    end

    def find_supplier(supplier_id)
      supplier = Supplier.of_company(@user.company_id).active.find_by(id: supplier_id)
      raise Error, "仕入先を選んでください。" unless supplier

      supplier
    end

    def build_lines(order, lines)
      raise Error, "明細を1行以上入力してください。" if lines.blank?

      lines.each do |line|
        request = ArrangementRequest.of_company(@user.company_id).find_by(id: line[:arrangement_request_id])
        raise NotFound, "申請が見つかりません。" unless request

        order.lines.build(company_id: @user.company_id, arrangement_request: request,
                          item_name: line[:item_name], quantity: line[:quantity],
                          unit_price: line[:unit_price], tax_category: line[:tax_category])
      end
    end

    def record_version(order, reason)
      order.versions.create!(company_id: order.company_id, version: order.version, snapshot: order.snapshot,
                             reason: reason, operator: @user, created_at: Time.current)
    end

    def notify_statuses(order, extra: [])
      (order.lines.reload.map(&:arrangement_request) + extra).uniq.each do |request|
        NotifyPurchaseStatusJob.perform_later(request.id)
      end
    end
  end
end
