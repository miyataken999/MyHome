<?php
$runnerProjectSettings = array(
	'restAPIReturnEncodedBinary' => '',
	'restAPIAcceptEncodedBinary' => '',
	'restAPIAuthType' => 'basic',
	'emailTemplates' => array(
		'English' => array(
			 
		) 
	),
	'landingSettings' => array(
		'type' => 1,
		'table' => 'newsmain',
		'pageId' => '',
		'page' => 'list',
		'url' => 'newsmain_list.php' 
	),
	'richTextEnabled' => true,
	'menuIds' => array( 
		'main',
		'secondary' 
	),
	'tablesAdvSecurity' => array(
		'newscategory' => array(
			'usersOwnerIdField' => 'id',
			'table' => 378841 
		),
		'newsmain' => array(
			'usersOwnerIdField' => 'id',
			'table' => 378857 
		),
		'newssubcategory' => array(
			'usersOwnerIdField' => 'id',
			'table' => 378897 
		),
		'newsusers' => array(
			'usersOwnerIdField' => 'id',
			'table' => 378914 
		),
		'newsreplyfriend' => array(
			'table' => 378934 
		),
		'newsadmin_main' => array(
			'usersOwnerIdField' => 'id',
			'table' => 378949 
		),
		'newsall_news' => array(
			'usersOwnerIdField' => 'id',
			'table' => 378981 
		) 
	),
	'hasCustomCss' => true,
	'hasCustomFunctionsJs' => true,
	'connEncryptInfo' => array(
		'Tables' => array(
			'encryptMethod' => 0,
			'encryptAlgorithm' => 128,
			'encryptKey' => '',
			'symmetricKey' => '',
			'certificate' => '',
			'connId' => 'Tables' 
		) 
	),
	'userTableKeys' => array( 
		'id' 
	),
	'phpSpreadsheet' => false,
	'ext' => 'php',
	'security' => array(
		'projectName' => 'News4',
		'loginDataSource' => 'newsusers',
		'loginForm' => 0,
		'dynamicPermissions' => false,
		'dpTablePrefix' => '',
		'dpTableConnId' => 'Tables',
		'providers' => array( 
			array(
				'type' => '%db',
				'activationField' => '',
				'active' => true,
				'code' => '00',
				'codeField' => '',
				'emailField' => 'email',
				'extUserIdField' => '',
				'fullnameField' => 'username',
				'label' => array(
					'text' => 'Database',
					'type' => 0 
				),
				'name' => 'db',
				'passwordField' => 'password',
				'phoneField' => '',
				'resetDateField' => '',
				'resetTokenField' => '',
				'table' => array(
					'connId' => 'Tables',
					'table' => 'newsusers' 
				),
				'twoFactorField' => '',
				'userGroupField' => 'group',
				'usernameField' => 'username',
				'userpicField' => '' 
			) 
		),
		'enabled' => true,
		'advancedSecurityAvailable' => true,
		'userGroupsAvailable' => true,
		'hardcodedLogin' => false,
		'defaultProviderCode' => '00',
		'adOnlyLogin' => false,
		'sessionControl' => array(
			'lifeTime' => 15,
			'sessionName' => 'qkQGQ5AVmkF7JivDG2Pj',
			'JWTSecret' => 'Ds4ub6CgTWUEXi4njyyQ' 
		),
		'registration' => array(
			'remindMethod' => 0,
			'hashAlgorithm' => 0,
			'adminEmail' => '',
			'caseInsensitiveLogin' => false,
			'changePasswordPage' => false,
			'hashPassword' => false,
			'notifyAdmin' => false,
			'notifyUser' => false,
			'registerPage' => false,
			'remindPasswordPage' => false,
			'sendActivationLink' => false,
			'passwordValidation' => array(
				'strong' => false,
				'minimumLength' => 8,
				'uniqueCharacters' => 4,
				'digitsAndSymbols' => 2,
				'upperAndLowerCase' => false 
			) 
		),
		'captchaSettings' => array(
			'captchaType' => 0,
			'siteKey' => '',
			'secretKey' => '',
			'passesCount' => 5 
		),
		'emailSettings' => array(
			'fromEmail' => '',
			'usePHPDefinedSMTP' => true,
			'useBuiltInMailer' => false,
			'SMTPServer' => 'localhost',
			'SMTPPort' => 25,
			'SMTPUser' => '',
			'SMTPPassword' => '',
			'securityProtocol' => 0 
		),
		'advancedSecurity' => array(
			'allowGuestLogin' => true 
		),
		'auditAndLocking' => array(
			'loggingMode' => 0,
			'loggingTable' => array(
				'connId' => 'Tables',
				'table' => '' 
			),
			'loggingFile' => 'audit.log',
			'logSecurityActions' => false,
			'lockAfterUnsuccessfulLogin' => false,
			'enableLocking' => false,
			'lockingTable' => array(
				'connId' => 'Tables',
				'table' => '' 
			),
			'tables' => array(
				 
			) 
		),
		'twoFactorSettings' => array(
			'available' => false,
			'required' => false,
			'enable' => true,
			'remember' => true,
			'types' => array(
				'totp' => true 
			),
			'twoFactorField' => '',
			'emailField' => '',
			'phoneField' => '',
			'codeField' => '',
			'projectName' => 'News' 
		),
		'staticPermissions' => array(
			'groups' => array(
				'<Default>' => array(
					'permissions' => array(
						'<global>' => array(
							'mask' => 'ADESPI',
							'table' => '<global>',
							'restrictedPages' => array(
								 
							) 
						),
						'newsadmin_main' => array(
							'mask' => 'AEDSP',
							'table' => 'newsadmin_main',
							'restrictedPages' => array(
								 
							) 
						),
						'newsall_news' => array(
							'mask' => '',
							'table' => 'newsall_news',
							'restrictedPages' => array(
								 
							) 
						),
						'newscategory' => array(
							'mask' => 'AEDSP',
							'table' => 'newscategory',
							'restrictedPages' => array(
								 
							) 
						),
						'newsmain' => array(
							'mask' => '',
							'table' => 'newsmain',
							'restrictedPages' => array(
								 
							) 
						),
						'newsreplyfriend' => array(
							'mask' => 'AEDSP',
							'table' => 'newsreplyfriend',
							'restrictedPages' => array(
								 
							) 
						),
						'newssubcategory' => array(
							'mask' => 'AEDSP',
							'table' => 'newssubcategory',
							'restrictedPages' => array(
								 
							) 
						),
						'newsusers' => array(
							'mask' => 'AEDSP',
							'table' => 'newsusers',
							'restrictedPages' => array(
								 
							) 
						) 
					),
					'username' => '<Default>',
					'admin' => false,
					'wrAdmin' => false 
				),
				'<Guest>' => array(
					'permissions' => array(
						'<global>' => array(
							'mask' => 'S',
							'table' => '<global>',
							'restrictedPages' => array(
								 
							) 
						),
						'newsadmin_main' => array(
							'mask' => '',
							'table' => 'newsadmin_main',
							'restrictedPages' => array(
								 
							) 
						),
						'newsall_news' => array(
							'mask' => 'SP',
							'table' => 'newsall_news',
							'restrictedPages' => array(
								 
							) 
						),
						'newscategory' => array(
							'mask' => '',
							'table' => 'newscategory',
							'restrictedPages' => array(
								 
							) 
						),
						'newsmain' => array(
							'mask' => 'SP',
							'table' => 'newsmain',
							'restrictedPages' => array(
								 
							) 
						),
						'newsreplyfriend' => array(
							'mask' => 'A',
							'table' => 'newsreplyfriend',
							'restrictedPages' => array(
								 
							) 
						),
						'newssubcategory' => array(
							'mask' => '',
							'table' => 'newssubcategory',
							'restrictedPages' => array(
								 
							) 
						),
						'newsusers' => array(
							'mask' => '',
							'table' => 'newsusers',
							'restrictedPages' => array(
								 
							) 
						) 
					),
					'username' => '<Guest>',
					'admin' => false,
					'wrAdmin' => false 
				) 
			) 
		),
		'dbProvider' => array(
			'type' => '%db',
			'activationField' => '',
			'active' => true,
			'code' => '00',
			'codeField' => '',
			'emailField' => 'email',
			'extUserIdField' => '',
			'fullnameField' => 'username',
			'label' => array(
				'text' => 'Database',
				'type' => 0 
			),
			'name' => 'db',
			'passwordField' => 'password',
			'phoneField' => '',
			'resetDateField' => '',
			'resetTokenField' => '',
			'table' => array(
				'connId' => 'Tables',
				'table' => 'newsusers' 
			),
			'twoFactorField' => '',
			'userGroupField' => 'group',
			'usernameField' => 'username',
			'userpicField' => '' 
		),
		'adAdminGroups' => array( 
			 
		),
		'showUserSource' => false,
		'dbProviderCodes' => array( 
			'00' 
		) 
	),
	'notifications' => array(
		'enabled' => false,
		'table' => array(
			'connId' => '',
			'table' => '' 
		) 
	),
	'allTables' => array(
		'newscategory' => array(
			'gid' => 378841,
			'name' => 'newscategory',
			'shortName' => 'newscategory',
			'type' => 0,
			'caption' => array(
				'English' => 'Category' 
			),
			'connId' => 'Tables',
			'color' => '',
			'originalTable' => 'newscategory' 
		),
		'newsmain' => array(
			'gid' => 378857,
			'name' => 'newsmain',
			'shortName' => 'newsmain',
			'type' => 0,
			'caption' => array(
				'English' => 'main' 
			),
			'connId' => 'Tables',
			'color' => '',
			'originalTable' => 'newsmain' 
		),
		'newssubcategory' => array(
			'gid' => 378897,
			'name' => 'newssubcategory',
			'shortName' => 'newssubcategory',
			'type' => 0,
			'caption' => array(
				'English' => 'Subcategory' 
			),
			'connId' => 'Tables',
			'color' => '000000',
			'originalTable' => 'newssubcategory' 
		),
		'newsusers' => array(
			'gid' => 378914,
			'name' => 'newsusers',
			'shortName' => 'newsusers',
			'type' => 0,
			'caption' => array(
				'English' => 'Users' 
			),
			'connId' => 'Tables',
			'color' => '',
			'originalTable' => 'newsusers' 
		),
		'newsreplyfriend' => array(
			'gid' => 378934,
			'name' => 'newsreplyfriend',
			'shortName' => 'newsreplyfriend',
			'type' => 0,
			'caption' => array(
				'English' => 'Newsreplyfriend' 
			),
			'connId' => 'Tables',
			'color' => '',
			'originalTable' => 'newsreplyfriend' 
		),
		'newsadmin_main' => array(
			'gid' => 378949,
			'name' => 'newsadmin_main',
			'shortName' => 'newsadmin_main',
			'type' => 1,
			'caption' => array(
				'English' => 'Main' 
			),
			'connId' => 'Tables',
			'color' => '',
			'originalTable' => 'newsmain' 
		),
		'newsall_news' => array(
			'gid' => 378981,
			'name' => 'newsall_news',
			'shortName' => 'newsall_news',
			'type' => 1,
			'caption' => array(
				'English' => 'all_news' 
			),
			'connId' => 'Tables',
			'color' => '',
			'originalTable' => 'newsmain' 
		) 
	),
	'tablesByShort' => array(
		'newscategory' => 'newscategory',
		'newsmain' => 'newsmain',
		'newssubcategory' => 'newssubcategory',
		'newsusers' => 'newsusers',
		'newsreplyfriend' => 'newsreplyfriend',
		'newsadmin_main' => 'newsadmin_main',
		'newsall_news' => 'newsall_news' 
	),
	'tablesByGood' => array(
		'newscategory' => 'newscategory',
		'newsmain' => 'newsmain',
		'newssubcategory' => 'newssubcategory',
		'newsusers' => 'newsusers',
		'newsreplyfriend' => 'newsreplyfriend',
		'newsadmin_main' => 'newsadmin_main',
		'newsall_news' => 'newsall_news' 
	),
	'events' => array( 
		array(
			'gid' => 378839,
			'type' => 'EVENT_ONSCREEN',
			'name' => 'background' 
		),
		array(
			'gid' => 378840,
			'type' => 'EVENT_ONSCREEN',
			'name' => 'category_menu' 
		),
		array(
			'gid' => 378838,
			'type' => 'EVENT_ONSCREEN',
			'name' => 'login_message' 
		),
		array(
			'gid' => 378837,
			'type' => 'EVENT_ONSCREEN',
			'name' => 'newsmain_mobile_toogle' 
		),
		array(
			'gid' => 378836,
			'type' => 'EVENT_ONSCREEN',
			'name' => 'tell_about' 
		) 
	),
	'languages' => array( 
		array(
			'name' => 'English',
			'nativeName' => 'English',
			'rtl' => false,
			'filename' => 'English.lng' 
		) 
	),
	'languageNames' => array( 
		'English' 
	),
	'defaultLanguage' => 'English',
	'detectDefaultLanguage' => true,
	'charset' => 'utf-8',
	'codepage' => 65001,
	'defaultConnID' => 'Tables',
	'wrConnectionID' => '',
	'settingsTable' => array(
		'connId' => '',
		'table' => '' 
	),
	'wizardBuild' => '44023',
	'projectBuild' => 'guXe5RqTf4CS',
	'projectTheme' => 'spacelab',
	'projectSize' => 'normal',
	'customErrorMsg' => array(
		'text' => 'Error occured.',
		'type' => 0 
	),
	'cloudSettings' => array(
		'cloudAmazonRegion' => '',
		'cloudAmazonBucket' => '',
		'cloudAmazonAccessKey' => '',
		'cloudAmazonSecretKey' => '',
		'cloudWasabiRegion' => '',
		'cloudWasabiBucket' => '',
		'cloudWasabiAccessKey' => '',
		'cloudWasabiSecretKey' => '',
		'cloudGDriveClientId' => '',
		'cloudGDriveClientSecret' => '',
		'cloudOneDriveClientId' => '',
		'cloudOneDriveClientSecret' => '',
		'cloudOneDriveDrive' => '',
		'cloudOneDriveAccountType' => 0,
		'cloudOneDriveDirectoryId' => '',
		'cloudDropboxClientId' => '',
		'cloudDropboxClientSecret' => '' 
	),
	'mapSettings' => array(
		'embed' => true,
		'provider' => 0,
		'apikey' => '' 
	),
	'viewPluginsWithJS' => array( 
		 
	),
	'rtlLanguages' => array(
		'English' => false 
	),
	'smsSettings' => array(
		'smsProvider' => 4,
		'iBusername' => '',
		'iBpassword' => '',
		'iBsender' => '',
		'essUsername' => '',
		'essPassword' => '',
		'essSender' => '',
		'gwApiToken' => '',
		'gwSender' => '',
		'mbAuth' => '',
		'mbSender' => '',
		'twilioSID' => '',
		'twilioAuth' => '',
		'twilioNumber' => '',
		'phoneField' => '',
		'counryCode' => '+1',
		'wauUsername' => '',
		'wauPassword' => '',
		'wauSender' => '' 
	) 
);

?>