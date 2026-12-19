<?php
$runnerProjectSettings = array(
	'restAPIReturnEncodedBinary' => true,
	'restAPIAuthType' => 'basic',
	'menuIds' => array( 
		'main' 
	),
	'tablesAdvSecurity' => array(
		'sqlite_sequence' => array(
			'table' => 379293 
		),
		'concierge_qa_logs' => array(
			'table' => 379313 
		),
		'extension_features' => array(
			'table' => 379355 
		),
		'feature_categories' => array(
			'table' => 379409 
		),
		'portal_links' => array(
			'table' => 379442 
		),
		'sqlite_sequence1' => array(
			'table' => 379481 
		),
		'v_active_features_summary' => array(
			'table' => 379500 
		) 
	),
	'phpSpreadsheet' => false,
	'ext' => 'php',
	'security' => array(
		'projectName' => '',
		'loginDataSource' => '',
		'loginForm' => 3,
		'dynamicPermissions' => false,
		'dpTablePrefix' => '',
		'dpTableConnId' => '',
		'providers' => array( 
			 
		),
		'enabled' => false,
		'advancedSecurityAvailable' => false,
		'userGroupsAvailable' => false,
		'hardcodedLogin' => false,
		'defaultProviderCode' => '',
		'adOnlyLogin' => false,
		'sessionControl' => array(
			'lifeTime' => 15,
			'sessionName' => '2Xc2hi5CNszvi9H78rv0',
			'JWTSecret' => 'ckRkbClsSfAmvGfAOlBK' 
		),
		'registration' => array(
			'remindMethod' => 0,
			'hashAlgorithm' => 0,
			'passwordValidation' => array(
				'strong' => false,
				'minimumLength' => 8,
				'uniqueCharacters' => 4,
				'digitsAndSymbols' => 2,
				'upperAndLowerCase' => false 
			),
			'registerPage' => false 
		),
		'captchaSettings' => array(
			'captchaType' => 0,
			'siteKey' => '',
			'secretKey' => '',
			'passesCount' => 5 
		),
		'emailSettings' => array(
			'fromEmail' => '',
			'usePHPDefinedSMTP' => false,
			'useBuiltInMailer' => false,
			'SMTPServer' => 'localhost',
			'SMTPPort' => 25,
			'SMTPUser' => '',
			'SMTPPassword' => '',
			'securityProtocol' => 0 
		),
		'advancedSecurity' => array(
			'allowGuestLogin' => false 
		),
		'auditAndLocking' => array(
			'loggingMode' => 0,
			'loggingTable' => array(
				'connId' => '',
				'table' => '' 
			),
			'loggingFile' => 'audit.log',
			'logSecurityActions' => false,
			'lockAfterUnsuccessfulLogin' => false,
			'enableLocking' => false,
			'lockingTable' => array(
				'connId' => '',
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
				 
			),
			'twoFactorField' => '',
			'emailField' => '',
			'phoneField' => '',
			'codeField' => '',
			'projectName' => '' 
		),
		'staticPermissions' => array(
			'groups' => array(
				 
			) 
		),
		'adAdminGroups' => array( 
			 
		),
		'showUserSource' => false,
		'dbProviderCodes' => array( 
			 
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
		'sqlite_sequence' => array(
			'gid' => 379293,
			'name' => 'sqlite_sequence',
			'shortName' => 'sqlite_sequence',
			'type' => 0,
			'caption' => array(
				'English' => 'Sqlite Sequence' 
			),
			'connId' => 'conn',
			'color' => 'b22222',
			'originalTable' => 'sqlite_sequence' 
		),
		'concierge_qa_logs' => array(
			'gid' => 379313,
			'name' => 'concierge_qa_logs',
			'shortName' => 'concierge_qa_logs',
			'type' => 0,
			'caption' => array(
				'English' => 'Concierge Qa Logs' 
			),
			'connId' => 'conn1',
			'color' => 'b22222',
			'originalTable' => 'concierge_qa_logs' 
		),
		'extension_features' => array(
			'gid' => 379355,
			'name' => 'extension_features',
			'shortName' => 'extension_features',
			'type' => 0,
			'caption' => array(
				'English' => 'Extension Features' 
			),
			'connId' => 'conn1',
			'color' => 'b22222',
			'originalTable' => 'extension_features' 
		),
		'feature_categories' => array(
			'gid' => 379409,
			'name' => 'feature_categories',
			'shortName' => 'feature_categories',
			'type' => 0,
			'caption' => array(
				'English' => 'Feature Categories' 
			),
			'connId' => 'conn1',
			'color' => 'db7093',
			'originalTable' => 'feature_categories' 
		),
		'portal_links' => array(
			'gid' => 379442,
			'name' => 'portal_links',
			'shortName' => 'portal_links',
			'type' => 0,
			'caption' => array(
				'English' => 'Portal Links' 
			),
			'connId' => 'conn1',
			'color' => '6b8e23',
			'originalTable' => 'portal_links' 
		),
		'sqlite_sequence1' => array(
			'gid' => 379481,
			'name' => 'sqlite_sequence1',
			'shortName' => 'sqlite_sequence1',
			'type' => 0,
			'caption' => array(
				'English' => 'Sqlite Sequence1' 
			),
			'connId' => 'conn1',
			'color' => 'b22222',
			'originalTable' => 'sqlite_sequence' 
		),
		'v_active_features_summary' => array(
			'gid' => 379500,
			'name' => 'v_active_features_summary',
			'shortName' => 'v_active_features_summary',
			'type' => 0,
			'caption' => array(
				'English' => 'V Active Features Summary' 
			),
			'connId' => 'conn1',
			'color' => '4682b4',
			'originalTable' => 'v_active_features_summary' 
		) 
	),
	'tablesByShort' => array(
		'sqlite_sequence' => 'sqlite_sequence',
		'concierge_qa_logs' => 'concierge_qa_logs',
		'extension_features' => 'extension_features',
		'feature_categories' => 'feature_categories',
		'portal_links' => 'portal_links',
		'sqlite_sequence1' => 'sqlite_sequence1',
		'v_active_features_summary' => 'v_active_features_summary' 
	),
	'tablesByGood' => array(
		'sqlite_sequence' => 'sqlite_sequence',
		'concierge_qa_logs' => 'concierge_qa_logs',
		'extension_features' => 'extension_features',
		'feature_categories' => 'feature_categories',
		'portal_links' => 'portal_links',
		'sqlite_sequence1' => 'sqlite_sequence1',
		'v_active_features_summary' => 'v_active_features_summary' 
	),
	'events' => array( 
		 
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
	'defaultConnID' => 'conn',
	'wrConnectionID' => '',
	'wizardBuild' => '44023',
	'projectBuild' => 'R1wpchvSskvH',
	'projectTheme' => 'cerulean',
	'projectSize' => 'small',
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