module LocalLogin
  # 手元の development では Cognito がないため、トークンを確かめず、決まった利用者の claims を返す。
  class AccessTokenVerifier
    def initialize(sub:, auth_time:)
      @claims = { "sub" => sub, "auth_time" => auth_time }.freeze
    end

    # @return [Hash] Cognito::AccessTokenVerifier#verify と同じく、UserCopyLoader が使う claims
    def verify(_token) = @claims
  end
end
